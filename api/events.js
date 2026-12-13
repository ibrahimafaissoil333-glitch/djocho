// Les sorties d'un organisateur : il ne voit et ne gère que les siennes,
// et c'est lui qui connaît (et peut changer) le code d'accès de chacune.
import { route, defaultSql, Bad, text, uuid, eventDate, jsonBody, currentUser, newSlug, newCode, details, payLink, euros } from "./_lib.js";
import { TYPES } from "./_types.js";

const typeOf = (v) => {
  if (typeof v !== "string" || !Object.hasOwn(TYPES, v)) throw new Bad("type de sortie inconnu");
  return v;
};

export const makeHandler = (getSql) => route(getSql, async (sql, req, res) => {
  const user = await currentUser(sql, req);
  if (!user) throw new Bad("connecte-toi d'abord", 401);

  if (req.method === "GET") {
    const events = await sql`
      select e.id, e.slug, e.access_code, e.titre, e.date_event, e.lieu, e.type,
             (select count(*)::int from event_items i where i.event_id = e.id) as nb_items,
             (select coalesce(sum(1 + p.accompagnants), 0)::int from event_participants p where p.event_id = e.id) as nb_pers
        from events e where e.owner_id = ${user.id} order by e.created_at desc`;
    return res.status(200).json({ user: { name: user.name, email: user.email }, events });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "méthode non autorisée" });
  const b = jsonBody(req);

  if (b.action === "create") {
    const titre = text(b.titre, 80, "Titre", true);
    const type = typeOf(b.type || "autre");
    const det = details(TYPES[type], b.details);
    const n = await sql`select count(*)::int as n from events where owner_id = ${user.id}`;
    if (n[0].n >= 50) throw new Bad("50 sorties maximum par compte");
    for (let i = 0; i < 5; i++) {
      const s = newSlug();
      const r = await sql`insert into events (slug, access_code, owner_id, titre, date_event, lieu, infos, type, rdv, details)
                          values (${s}, ${newCode()}, ${user.id}, ${titre}, ${eventDate(b.date_event)},
                                  ${text(b.lieu, 120, "Lieu")}, ${text(b.infos, 500, "Message")},
                                  ${type}, ${text(b.rdv, 160, "Point de rencontre")}, ${JSON.stringify(det)}::jsonb)
                          on conflict (slug) do nothing returning id, slug, access_code`;
      if (r[0]) {
        // La liste proposée pour ce type (l'organisateur peut ensuite enlever ou ajouter).
        const list = b.suggest ? TYPES[type].suggest.map(([c, n, q]) => ({ c, n, q })) : [];
        if (list.length) {
          await sql`insert into event_items (event_id, categorie, nom, quantite, created_at)
                    select ${r[0].id}, x.c, x.n, x.q, now() + (x.o * interval '1 millisecond')
                      from json_to_recordset(${JSON.stringify(list.map((x, o) => ({ ...x, o })))}::json)
                        as x(c text, n text, q text, o int)`;
        }
        return res.status(200).json({ slug: r[0].slug, code: r[0].access_code });
      }
    }
    throw new Bad("réessaie", 500);
  }

  const id = uuid(b.id);
  if (b.action === "update") {
    const type = typeOf(b.type);
    const det = details(TYPES[type], b.details);
    const r = await sql`update events set titre = ${text(b.titre, 80, "Titre") || "DJOCHO"},
                          date_event = ${eventDate(b.date_event)}, lieu = ${text(b.lieu, 120, "Lieu")},
                          infos = ${text(b.infos, 500, "Message")}, type = ${type},
                          rdv = ${text(b.rdv, 160, "Point de rencontre")}, details = ${JSON.stringify(det)}::jsonb,
                          rev = rev + 1, updated_at = now()
                        where id = ${id} and owner_id = ${user.id} returning id`;
    if (!r[0]) throw new Bad("sortie introuvable", 404);
    return res.status(200).json({ ok: true });
  }
  if (b.action === "setPay") {
    // Cotisation : pour quoi, combien par personne, et le lien où payer.
    // Si le lien change, la date est notée et montrée aux invités (contre les fraudes).
    const link = payLink(b.pay_link);
    const r = await sql`update events set pay_label = ${text(b.pay_label, 80, "Cotisation")},
                          pay_part = ${euros(b.pay_part, "Montant")},
                          pay_link_at = case when pay_link is distinct from ${link} then (case when ${link} = '' then null else now() end) else pay_link_at end,
                          pay_link = ${link}, rev = rev + 1, updated_at = now()
                        where id = ${id} and owner_id = ${user.id} returning id`;
    if (!r[0]) throw new Bad("sortie introuvable", 404);
    return res.status(200).json({ ok: true });
  }
  if (b.action === "newCode") {
    // Nouveau code : l'ancien ne marche plus (utile si le code a circulé).
    const r = await sql`update events set access_code = ${newCode()}, rev = rev + 1, updated_at = now()
                        where id = ${id} and owner_id = ${user.id} returning access_code`;
    if (!r[0]) throw new Bad("sortie introuvable", 404);
    await sql`delete from event_code_fail where event_id = ${id}`;
    return res.status(200).json({ code: r[0].access_code });
  }
  if (b.action === "delete") {
    const r = await sql`delete from events where id = ${id} and owner_id = ${user.id} returning id`;
    if (!r[0]) throw new Bad("sortie introuvable", 404);
    return res.status(200).json({ ok: true });
  }
  throw new Bad("action inconnue");
});

export default makeHandler(defaultSql);
