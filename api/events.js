// Les sorties d'un organisateur : il ne voit et ne gère que les siennes,
// et c'est lui qui connaît (et peut changer) le code d'accès de chacune.
import { route, defaultSql, Bad, text, uuid, eventDate, jsonBody, currentUser, newSlug, newCode } from "./_lib.js";

export const makeHandler = (getSql) => route(getSql, async (sql, req, res) => {
  const user = await currentUser(sql, req);
  if (!user) throw new Bad("connecte-toi d'abord", 401);

  if (req.method === "GET") {
    const events = await sql`
      select e.id, e.slug, e.access_code, e.titre, e.date_event, e.lieu,
             (select count(*)::int from event_items i where i.event_id = e.id) as nb_items,
             (select coalesce(sum(1 + p.accompagnants), 0)::int from event_participants p where p.event_id = e.id) as nb_pers
        from events e where e.owner_id = ${user.id} order by e.created_at desc`;
    return res.status(200).json({ user: { name: user.name, email: user.email }, events });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "méthode non autorisée" });
  const b = jsonBody(req);

  if (b.action === "create") {
    const titre = text(b.titre, 80, "Titre", true);
    const n = await sql`select count(*)::int as n from events where owner_id = ${user.id}`;
    if (n[0].n >= 50) throw new Bad("50 sorties maximum par compte");
    for (let i = 0; i < 5; i++) {
      const s = newSlug();
      const r = await sql`insert into events (slug, access_code, owner_id, titre, date_event, lieu, infos)
                          values (${s}, ${newCode()}, ${user.id}, ${titre}, ${eventDate(b.date_event)},
                                  ${text(b.lieu, 120, "Lieu")}, ${text(b.infos, 500, "Message")})
                          on conflict (slug) do nothing returning slug, access_code`;
      if (r[0]) return res.status(200).json({ slug: r[0].slug, code: r[0].access_code });
    }
    throw new Bad("réessaie", 500);
  }

  const id = uuid(b.id);
  if (b.action === "update") {
    const r = await sql`update events set titre = ${text(b.titre, 80, "Titre") || "DJOCHO"},
                          date_event = ${eventDate(b.date_event)}, lieu = ${text(b.lieu, 120, "Lieu")},
                          infos = ${text(b.infos, 500, "Message")}, rev = rev + 1, updated_at = now()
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
