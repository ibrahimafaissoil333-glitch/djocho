// La liste d'UNE sortie, retrouvée par son lien unique.
// Les invités n'ont pas besoin de compte, mais il leur faut le lien ET le code d'accès
// à 6 chiffres que l'organisateur leur donne. L'organisateur connecté passe sans code.
// Aucune requête ne peut lire ou modifier une autre sortie que celle du lien.
import { route, defaultSql, Bad, text, uuid, slug, image, jsonBody, currentUser, clientIp, sameCode, euros, payLink } from "./_lib.js";
import { TYPES } from "./_types.js";

const catsOf = (type) => (TYPES[type] || TYPES.autre).cats;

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
    await sql`insert into event_code_fail (event_id, ip) values (${ev.id}, ${ip})`;
    throw Object.assign(new Bad("code d'accès incorrect", 403), { needCode: true });
  }
  return user;
}

async function snapshot(sql, ev, user) {
  const [e, items, people, payments] = await sql.transaction([
    sql`select id, titre, date_event, lieu, infos, type, rdv, details, pay_label, pay_part::float8 as pay_part,
               pay_link, pay_link_at, rev from events where id = ${ev.id}`,
    sql`select id, categorie, nom, quantite, montant::float8 as montant, valide, checked_by, lien,
               photo is not null as has_photo, extract(epoch from updated_at)::bigint::text as photo_v
          from event_items where event_id = ${ev.id} order by created_at, id`,
    sql`select id, nom, accompagnants from event_participants where event_id = ${ev.id} order by created_at, id`,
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

async function write(sql, ev, b, isOwner) {
  const E = ev.id;
  switch (b.action) {
    case "addItem": {
      if (!catsOf(ev.type).includes(b.categorie)) throw new Bad("rubrique inconnue");
      const nom = text(b.nom, 120, "Nom", true);
      const n = await sql`select count(*)::int as n from event_items where event_id = ${E}`;
      if (n[0].n >= 500) throw new Bad("liste pleine (500 lignes max)");
      return sql`insert into event_items (event_id, categorie, nom) values (${E}, ${b.categorie}, ${nom})`;
    }
    case "toggleItem": {
      const by = b.valide ? text(b.by, 40, "Prénom", true) : "";
      return sql`update event_items set valide = ${!!b.valide}, checked_by = ${by}, updated_at = now()
                 where id = ${uuid(b.id)} and event_id = ${E}`;
    }
    case "updateItem": {
      const montant = Math.round((Number(b.montant) || 0) * 100) / 100;
      if (montant < 0 || montant > 100000) throw new Bad("montant invalide");
      // Lien de preuve (billets achetés, réservation…) : https uniquement, comme pour la cotisation.
      const lien = payLink(b.lien);
      return sql`update event_items set nom = ${text(b.nom, 120, "Nom", true)},
                   quantite = ${text(b.quantite, 60, "Quantité")}, montant = ${montant}, lien = ${lien}, updated_at = now()
                 where id = ${uuid(b.id)} and event_id = ${E}`;
    }
    case "deleteItem":
      return sql`delete from event_items where id = ${uuid(b.id)} and event_id = ${E}`;
    case "setPhoto":
      return sql`update event_items set photo = ${image(b.photo, 400000)}, updated_at = now()
                 where id = ${uuid(b.id)} and event_id = ${E}`;
    case "addParticipant": {
      const nom = text(b.nom, 40, "Prénom", true);
      const acc = Math.max(0, Math.min(50, parseInt(b.accompagnants, 10) || 0));
      const n = await sql`select count(*)::int as n from event_participants where event_id = ${E}`;
      if (n[0].n >= 200) throw new Bad("trop de participants (200 max)");
      return sql`insert into event_participants (event_id, nom, accompagnants) values (${E}, ${nom}, ${acc})`;
    }
    case "deleteParticipant":
      // Retirer quelqu'un de la sortie : réservé à l'organisateur.
      if (!isOwner) throw new Bad("seul l'organisateur peut retirer quelqu'un", 403);
      return sql`delete from event_participants where id = ${uuid(b.id)} and event_id = ${E}`;
    // Cotisation : seul l'organisateur confirme qu'il a reçu l'argent.
    case "addPayment": {
      if (!isOwner) throw new Bad("seul l'organisateur peut confirmer un paiement", 403);
      const nom = text(b.nom, 40, "Prénom", true);
      const montant = euros(b.montant, "Montant");
      if (!(montant > 0)) throw new Bad("indique le montant reçu");
      const n = await sql`select count(*)::int as n from event_payments where event_id = ${E}`;
      if (n[0].n >= 500) throw new Bad("trop de paiements (500 max)");
      return sql`insert into event_payments (event_id, nom, montant) values (${E}, ${nom}, ${montant})`;
    }
    case "deletePayment":
      if (!isOwner) throw new Bad("seul l'organisateur peut modifier la cotisation", 403);
      return sql`delete from event_payments where id = ${uuid(b.id)} and event_id = ${E}`;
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
    const q = await write(sql, ev, b, !!user && user.id === ev.owner_id);
    await sql.transaction([q, sql`update events set rev = rev + 1 where id = ${ev.id}`]);
    return res.status(200).json({ ok: true });
  }
  res.setHeader("allow", "GET, POST");
  return res.status(405).json({ error: "méthode non autorisée" });
});

export default makeHandler(defaultSql);
