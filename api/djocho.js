// La liste d'UNE sortie, retrouvée par son lien unique.
// Les invités n'ont pas besoin de compte, mais il leur faut le lien ET le code d'accès
// à 6 chiffres que l'organisateur leur donne. L'organisateur connecté passe sans code.
// Aucune requête ne peut lire ou modifier une autre sortie que celle du lien.
import crypto from "node:crypto";
import { route, defaultSql, Bad, text, uuid, slug, image, jsonBody, currentUser, clientIp, sameCode, euros, payLink,
         newToken, tokenHash, sameHash } from "./_lib.js";
import { TYPES } from "./_types.js";

const catsOf = (type) => (TYPES[type] || TYPES.autre).cats;
const MODES = ["", "train", "metro", "bus", "tram", "voiture", "covoiturage", "taxi", "velo", "pied", "avion"];
const STATUTS = ["oui", "peutetre", "non"];
// Adresse : du texte (« Gare Saint-Lazare »), une position (« 48.87, 2.32 ») ou un lien de position
// collé (Google Maps, suivi du taxi…). Un lien doit être en https, comme partout ailleurs.
const adresse = (v) => {
  const s = text(v, 300, "Adresse");
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.includes("://")) {
    const u = payLink(s);
    if (u.length > 160) throw new Bad("lien de position trop long (160 caractères max)");
    return u;
  }
  if (s.length > 160) throw new Bad("Adresse trop longue (160 caractères max)");
  return s;
};
const statutOf = (v) => { if (!STATUTS.includes(v)) throw new Bad("réponse invalide"); return v; };
// Joueurs d'une équipe : une liste de prénoms séparés par des virgules (30 max).
const membres = (v) => {
  const list = text(v, 1000, "Joueurs").split(",").map((x) => x.trim()).filter(Boolean);
  if (list.length > 30) throw new Bad("30 joueurs maximum par équipe");
  for (const n of list) if (n.length > 40) throw new Bad("prénom trop long");
  const out = list.join(", ");
  if (out.length > 400) throw new Bad("liste de joueurs trop longue");
  return out;
};

async function findEvent(sql, s) {
  const r = await sql`select id, owner_id, rev, access_code, type from events where slug = ${slug(s)}`;
  if (!r[0]) throw new Bad("cette sortie n'existe pas ou a été supprimée", 404);
  return r[0];
}

// Porte d'entrée : organisateur connecté, ou bon code d'accès.
// Trop d'essais ratés = blocage 15 minutes (par appareil, et pour la sortie entière).
async function checkAccess(sql, req, ev) {
  const user = await currentUser(sql, req);
  if (user && user.id === ev.owner_id) return user;
  const code = String((req.headers && req.headers["x-code-acces"]) || "").trim().slice(0, 12);
  const ip = clientIp(req);
  const f = await sql`select count(*) filter (where ip = ${ip})::int as moi, count(*)::int as tous
                      from event_code_fail where event_id = ${ev.id} and at > now() - interval '15 minutes'`;
  if (f[0].moi >= 10 || f[0].tous >= 100) throw new Bad("trop d'essais, réessaie dans 15 minutes", 429);
  if (!code) throw Object.assign(new Bad("code d'accès requis", 403), { needCode: true });
  if (!sameCode(code, ev.access_code)) {
    await sql.transaction([
      sql`insert into event_code_fail (event_id, ip) values (${ev.id}, ${ip})`,
      sql`delete from event_code_fail where at < now() - interval '1 day'`,
    ]);
    throw Object.assign(new Bad("code d'accès incorrect", 403), { needCode: true });
  }
  return user;
}

async function snapshot(sql, ev, user) {
  const [e, items, people, payments] = await sql.transaction([
    sql`select id, titre, date_event, lieu, infos, type, rdv, details, pay_label, pay_part::float8 as pay_part,
               pay_link, pay_link_at, rev from events where id = ${ev.id}`,
    sql`select id, categorie, nom, quantite, montant::float8 as montant, valide, checked_by, added_by, photo_by, lien, note, heure, adresse, mode, membres,
               photo is not null as has_photo, extract(epoch from updated_at)::bigint::text as photo_v
          from event_items where event_id = ${ev.id} order by created_at, id`,
    sql`select id, nom, accompagnants, statut from event_participants where event_id = ${ev.id} order by created_at, id`,
    sql`select id, nom, montant::float8 as montant from event_payments where event_id = ${ev.id} order by created_at, id`,
  ]);
  const event = e[0];
  const rev = Number(event.rev);
  delete event.rev;
  event.is_owner = !!user && user.id === ev.owner_id;
  if (event.is_owner) event.access_code = ev.access_code;   // le code n'est montré qu'à l'organisateur
  event.cats = catsOf(event.type);
  return { rev, items, participants: people, payments, event };
}

// Renvoie toujours un objet { q, out } : la requête n'est PAS lancée ici. Elle part ensuite
// dans la même transaction que le compteur de version (rev), en une seule fois.
// (Renvoyer la requête seule depuis une fonction async la lancerait tout de suite.)
async function write(sql, ev, b, isOwner) {
  const E = ev.id;
  switch (b.action) {
    case "addItem": {
      if (!catsOf(ev.type).includes(b.categorie)) throw new Bad("rubrique inconnue");
      const nom = text(b.nom, 120, "Nom", true);
      const n = await sql`select count(*)::int as n from event_items where event_id = ${E}`;
      if (n[0].n >= 500) throw new Bad("liste pleine (500 lignes max)");
      const by = text(b.by, 40, "Nom");   // qui ajoute (prénom et nom donnés par la personne)
      return { q: sql`insert into event_items (event_id, categorie, nom, added_by) values (${E}, ${b.categorie}, ${nom}, ${by})` };
    }
    case "toggleItem": {
      const by = b.valide ? text(b.by, 40, "Prénom", true) : "";
      return { q: sql`update event_items set valide = ${!!b.valide}, checked_by = ${by}, updated_at = now()
                 where id = ${uuid(b.id)} and event_id = ${E}` };
    }
    case "updateItem": {
      const montant = Math.round((Number(b.montant) || 0) * 100) / 100;
      if (montant < 0 || montant > 100000) throw new Bad("montant invalide");
      // Lien de preuve (billets achetés, réservation…) : https uniquement, comme pour la cotisation.
      const lien = payLink(b.lien);
      const mode = b.mode || "";
      if (!MODES.includes(mode)) throw new Bad("type de transport inconnu");
      return { q: sql`update event_items set nom = ${text(b.nom, 120, "Nom", true)},
                   quantite = ${text(b.quantite, 60, "Quantité")}, montant = ${montant}, lien = ${lien},
                   note = ${text(b.note, 200, "Détails")}, heure = ${text(b.heure, 30, "Heure")},
                   adresse = ${adresse(b.adresse)}, mode = ${mode}, membres = ${membres(b.membres)},
                   updated_at = now()
                 where id = ${uuid(b.id)} and event_id = ${E}` };
    }
    case "deleteItem":
      return { q: sql`delete from event_items where id = ${uuid(b.id)} and event_id = ${E}` };
    case "setPhoto": {
      // photo à null = retirer la photo ; 150 photos au maximum par sortie
      if (b.photo !== null) {
        const n = await sql`select count(*)::int as n from event_items where event_id = ${E} and photo is not null and id <> ${uuid(b.id)}`;
        if (n[0].n >= 150) throw new Bad("trop de photos dans cette sortie (150 max)");
      }
      const by = b.photo === null ? "" : text(b.by, 40, "Nom");
      return { q: sql`update event_items set photo = ${b.photo === null ? null : image(b.photo, 400000)}, photo_by = ${by}, updated_at = now()
                 where id = ${uuid(b.id)} and event_id = ${E}` };
    }
    case "addParticipant": {
      // Chacun répond « je viens », « pas sûr » ou « je ne viens pas ». Il reçoit un jeton secret
      // (gardé sur son téléphone) qui lui permet, à lui seul, de changer sa réponse plus tard.
      const nom = text(b.nom, 40, "Prénom", true);
      const statut = statutOf(b.statut || "oui");
      const acc = statut === "oui" ? Math.max(0, Math.min(50, parseInt(b.accompagnants, 10) || 0)) : 0;
      const n = await sql`select count(*)::int as n from event_participants where event_id = ${E}`;
      if (n[0].n >= 200) throw new Bad("trop de participants (200 max)");
      const id = crypto.randomUUID(), token = newToken();
      return { q: sql`insert into event_participants (id, event_id, nom, accompagnants, statut, secret_hash)
                      values (${id}, ${E}, ${nom}, ${acc}, ${statut}, ${tokenHash(token)})`,
               out: { participant: { id, token } } };
    }
    case "setStatut": {
      const id = uuid(b.id);
      const statut = statutOf(b.statut);
      const acc = statut === "oui" ? Math.max(0, Math.min(50, parseInt(b.accompagnants, 10) || 0)) : 0;
      if (!isOwner) {
        const r = await sql`select secret_hash from event_participants where id = ${id} and event_id = ${E}`;
        if (!r[0] || !sameHash(r[0].secret_hash, tokenHash(b.token))) throw new Bad("tu ne peux changer que ta propre réponse", 403);
      }
      return { q: sql`update event_participants set statut = ${statut}, accompagnants = ${acc}
                 where id = ${id} and event_id = ${E}` };
    }
    case "deleteParticipant":
      // Retirer quelqu'un de la sortie : réservé à l'organisateur.
      if (!isOwner) throw new Bad("seul l'organisateur peut retirer quelqu'un", 403);
      return { q: sql`delete from event_participants where id = ${uuid(b.id)} and event_id = ${E}` };
    // Cotisation : seul l'organisateur confirme qu'il a reçu l'argent.
    case "addPayment": {
      if (!isOwner) throw new Bad("seul l'organisateur peut confirmer un paiement", 403);
      const nom = text(b.nom, 40, "Prénom", true);
      const montant = euros(b.montant, "Montant");
      if (!(montant > 0)) throw new Bad("indique le montant reçu");
      const n = await sql`select count(*)::int as n from event_payments where event_id = ${E}`;
      if (n[0].n >= 500) throw new Bad("trop de paiements (500 max)");
      return { q: sql`insert into event_payments (event_id, nom, montant) values (${E}, ${nom}, ${montant})` };
    }
    case "deletePayment":
      if (!isOwner) throw new Bad("seul l'organisateur peut modifier la cotisation", 403);
      return { q: sql`delete from event_payments where id = ${uuid(b.id)} and event_id = ${E}` };
    default:
      throw new Bad("action inconnue");
  }
}

export const makeHandler = (getSql) => route(getSql, async (sql, req, res) => {
  if (req.method === "GET") {
    const q = req.query || {};
    const ev = await findEvent(sql, q.e);
    const user = await checkAccess(sql, req, ev);
    if (q.photo) {
      const r = await sql`select photo from event_items where id = ${uuid(q.photo)} and event_id = ${ev.id}`;
      return res.status(200).json({ data: r[0] ? r[0].photo : null });
    }
    const known = Number(q.rev);
    if (Number.isFinite(known) && known >= 0 && Number(ev.rev) === known) {
      return res.status(200).json({ rev: known, changed: false });
    }
    return res.status(200).json(await snapshot(sql, ev, user));
  }
  if (req.method === "POST") {
    const b = jsonBody(req);
    const ev = await findEvent(sql, b.e);
    const user = await checkAccess(sql, req, ev);
    const { q, out } = await write(sql, ev, b, !!user && user.id === ev.owner_id);
    await sql.transaction([q, sql`update events set rev = rev + 1 where id = ${ev.id}`]);
    return res.status(200).json(Object.assign({ ok: true }, out || {}));
  }
  res.setHeader("allow", "GET, POST");
  return res.status(405).json({ error: "méthode non autorisée" });
});

export default makeHandler(defaultSql);
