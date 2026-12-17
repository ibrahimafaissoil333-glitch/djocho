// Comptes organisateurs : inscription, connexion, déconnexion, « qui suis-je ».
import crypto from "node:crypto";
import { route, defaultSql, Bad, text, jsonBody, hashPassword, checkPassword,
         createSession, currentUser, endSession, clientIp } from "./_lib.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cleanEmail = (v) => {
  const e = text(v, 200, "Email", true).toLowerCase();
  if (!EMAIL.test(e)) throw new Bad("email invalide");
  return e;
};
const password = (v) => {
  if (typeof v !== "string" || v.length < 8) throw new Bad("mot de passe trop court (8 caractères min)");
  if (v.length > 200) throw new Bad("mot de passe trop long");
  return v;
};

// Empreinte factice (mot de passe aléatoire jamais utilisé), pour un temps de réponse constant.
const DUMMY = hashPassword(crypto.randomBytes(18).toString("base64"));

export const makeHandler = (getSql) => route(getSql, async (sql, req, res) => {
  if (req.method === "GET") {
    const user = await currentUser(sql, req);
    return res.status(200).json({ user: user ? { name: user.name, email: user.email } : null });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "méthode non autorisée" });
  const b = jsonBody(req);

  const ip = clientIp(req);
  // Anti-robots : 10 comptes par heure et par appareil au maximum.
  if (b.action === "signup") {
    const sp = await sql`select count(*)::int as n from app_login_fail
                         where email = ${"signup:" + ip} and at > now() - interval '1 hour'`;
    if (sp[0].n >= 10) throw new Bad("trop de comptes créés, réessaie plus tard", 429);
    await sql`insert into app_login_fail (email) values (${"signup:" + ip})`;
    const name = text(b.name, 40, "Prénom", true);
    const email = cleanEmail(b.email);
    const pass = hashPassword(password(b.password));
    const r = await sql`insert into app_users (email, name, pass) values (${email}, ${name}, ${pass})
                        on conflict (email) do nothing returning id`;
    if (!r[0]) throw new Bad("un compte existe déjà avec cet email", 409);
    await createSession(sql, res, r[0].id);
    return res.status(200).json({ user: { name, email } });
  }

  if (b.action === "login") {
    const email = cleanEmail(b.email);
    const pw = typeof b.password === "string" ? b.password.slice(0, 200) : "";
    const fails = await sql`select count(*)::int as n from app_login_fail
                            where email = ${email} and at > now() - interval '15 minutes'`;
    const ipf = await sql`select count(*)::int as n from app_login_fail
                          where email = ${"ip:" + ip} and at > now() - interval '15 minutes'`;
    if (fails[0].n >= 8 || ipf[0].n >= 30) throw new Bad("trop d'essais, réessaie dans 15 minutes", 429);
    const r = await sql`select id, name, pass from app_users where email = ${email}`;
    // Même temps de réponse que l'email existe ou non : on vérifie toujours un mot de passe.
    const ok = checkPassword(pw, r[0] ? r[0].pass : DUMMY);
    if (!r[0] || !ok) {
      await sql.transaction([sql`insert into app_login_fail (email) values (${email})`,
                             sql`insert into app_login_fail (email) values (${"ip:" + ip})`]);
      throw new Bad("email ou mot de passe incorrect", 401);
    }
    await sql`delete from app_login_fail where email = ${email}`;
    await sql`delete from app_sessions where expires_at < now()`;
    await sql`delete from app_login_fail where at < now() - interval '1 day'`;
    await createSession(sql, res, r[0].id);
    return res.status(200).json({ user: { name: r[0].name, email } });
  }

  if (b.action === "logout") {
    await endSession(sql, req, res);
    return res.status(200).json({ ok: true });
  }
  throw new Bad("action inconnue");
});

export default makeHandler(defaultSql);
