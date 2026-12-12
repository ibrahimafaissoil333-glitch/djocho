// La liste d'UNE sortie, retrouvée par son lien unique.
// Les invités n'ont pas besoin de compte : connaître le lien suffit.
// Aucune requête ne peut lire ou modifier une autre sortie que celle du lien.
import { route, defaultSql, Bad, text, uuid, slug, image, jsonBody, currentUser } from "./_lib.js";

const CATS = ["VIANDE ET GRILLADES", "DESSERT", "COTISATION", "ACCOMPAGNEMENT", "BOISSON", "MATÉRIEL"];

async function findEvent(sql, s) {
  const r = await sql`select id, owner_id, rev from events where slug = ${slug(s)}`;
  if (!r[0]) throw new Bad("cette sortie n'existe pas ou a été supprimée", 404);
  return r[0];
}

async function snapshot(sql, ev, user) {
  const [e, items, people] = await sql.transaction([
    sql`select id, titre, date_event, lieu, infos, rev, logo is not null as has_logo,
               extract(epoch from updated_at)::bigint::text as logo_v
          from events where id = ${ev.id}`,
    sql`select id, categorie, nom, quantite, montant::float8 as montant, valide, checked_by,
               photo is not null as has_photo, extract(epoch from updated_at)::bigint::text as photo_v
          from event_items where event_id = ${ev.id} order by created_at, id`,
    sql`select id, nom, accompagnants from event_participants where event_id = ${ev.id} order by created_at, id`,
  ]);
  const event = e[0];
  const rev = Number(event.rev);
  delete event.rev;
  event.is_owner = !!user && user.id === ev.owner_id;
  return { rev, items, participants: people, event };
}

async function write(sql, ev, b) {
  const E = ev.id;
  switch (b.action) {
    case "addItem": {
      if (!CATS.includes(b.categorie)) throw new Bad("catégorie inconnue");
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
      return sql`update event_items set nom = ${text(b.nom, 120, "Nom", true)},
                   quantite = ${text(b.quantite, 60, "Quantité")}, montant = ${montant}, updated_at = now()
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
      return sql`delete from event_participants where id = ${uuid(b.id)} and event_id = ${E}`;
    default:
      throw new Bad("action inconnue");
  }
}

export const makeHandler = (getSql) => route(getSql, async (sql, req, res) => {
  if (req.method === "GET") {
    const q = req.query || {};
    const ev = await findEvent(sql, q.e);
    if (q.photo) {
      const r = await sql`select photo from event_items where id = ${uuid(q.photo)} and event_id = ${ev.id}`;
      return res.status(200).json({ data: r[0] ? r[0].photo : null });
    }
    if (q.logo) {
      const r = await sql`select logo from events where id = ${ev.id}`;
      return res.status(200).json({ data: r[0].logo });
    }
    const known = Number(q.rev);
    if (Number.isFinite(known) && known >= 0 && Number(ev.rev) === known) {
      return res.status(200).json({ rev: known, changed: false });
    }
    return res.status(200).json(await snapshot(sql, ev, await currentUser(sql, req)));
  }
  if (req.method === "POST") {
    const b = jsonBody(req);
    const ev = await findEvent(sql, b.e);
    const q = await write(sql, ev, b);
    await sql.transaction([q, sql`update events set rev = rev + 1 where id = ${ev.id}`]);
    return res.status(200).json({ ok: true });
  }
  res.setHeader("allow", "GET, POST");
  return res.status(405).json({ error: "méthode non autorisée" });
});

export default makeHandler(defaultSql);
