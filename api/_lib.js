// Outils partagés par les fonctions serveur (fichier non publié comme route : il commence par "_").
import { neon } from "@neondatabase/serverless";
import crypto from "node:crypto";

export const defaultSql = () => (process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null);

export class Bad extends Error {
  constructor(msg, status = 400) { super(msg); this.status = status; }
}

export const text = (v, max, name, required = false) => {
  const s = typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
  if (required && !s) throw new Bad(`${name} manquant`);
  if (s.length > max) throw new Bad(`${name} trop long (${max} caractères max)`);
  return s;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuid = (v) => {
  if (typeof v !== "string" || !UUID.test(v)) throw new Bad("identifiant invalide");
  return v;
};
export const slug = (v) => {
  if (typeof v !== "string" || !/^[A-Za-z0-9]{10}$/.test(v)) throw new Bad("lien invalide", 404);
  return v;
};
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
export const image = (v, maxLen) => {
  if (typeof v !== "string" || !IMG.test(v)) throw new Bad("image invalide");
  if (v.length > maxLen) throw new Bad("image trop lourde");
  return v;
};
export const eventDate = (v) => {
  const d = text(v, 40, "Date");
  if (d && isNaN(new Date(d))) throw new Bad("date invalide");
  return d;
};

// Lien unique d'une sortie : 10 caractères aléatoires (environ 59 bits).
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
export function newSlug() {
  let s = "";
  while (s.length < 10) {
    const b = crypto.randomBytes(1)[0];
    if (b < ALPHA.length * Math.floor(256 / ALPHA.length)) s += ALPHA[b % ALPHA.length];
  }
  return s;
}

// Mots de passe : jamais stockés en clair, seulement leur empreinte scrypt.
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("base64")}$${h.toString("base64")}`;
}
export function checkPassword(pw, stored) {
  const [kind, salt, hash] = String(stored).split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64");
  const got = crypto.scryptSync(pw, Buffer.from(salt, "base64"), want.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(want, got);
}

// Sessions : un jeton aléatoire dans un cookie HttpOnly ; la base ne garde que son empreinte.
const COOKIE = "djocho_session";
const DAYS = 30;
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
// Jeton secret d'un invité (pour changer sa propre réponse) : la base ne garde que son empreinte.
export const newToken = () => crypto.randomBytes(24).toString("base64url");
export const tokenHash = (t) => sha(String(t));
export function sameHash(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

export async function createSession(sql, res, userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  await sql`insert into app_sessions (token_hash, user_id, expires_at)
            values (${sha(token)}, ${userId}, now() + make_interval(days => ${DAYS}))`;
  res.setHeader("set-cookie",
    `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DAYS * 86400}`);
}
function readToken(req) {
  const raw = (req.headers && req.headers.cookie) || "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return v.join("=");
  }
  return null;
}
export async function currentUser(sql, req) {
  const token = readToken(req);
  if (!token || token.length > 100) return null;
  const r = await sql`select u.id, u.email, u.name from app_sessions s join app_users u on u.id = s.user_id
                      where s.token_hash = ${sha(token)} and s.expires_at > now()`;
  return r[0] || null;
}
export async function endSession(sql, req, res) {
  const token = readToken(req);
  if (token) await sql`delete from app_sessions where token_hash = ${sha(token)}`;
  res.setHeader("set-cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}

// Corps JSON obligatoire pour les écritures : un autre site ne peut pas en envoyer à notre place.
export function jsonBody(req) {
  const ct = String((req.headers && req.headers["content-type"]) || "");
  if (!ct.includes("application/json")) throw new Bad("format de requête invalide");
  const origin = req.headers && req.headers.origin;
  if (origin && req.headers.host && new URL(origin).host !== req.headers.host) throw new Bad("origine refusée", 403);
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || typeof b !== "object") throw new Bad("requête invalide");
  return b;
}

// Adresse IP du visiteur (fournie par Vercel), pour limiter les essais de code.
export function clientIp(req) {
  const h = (req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"])) || "";
  return String(h).split(",")[0].trim().slice(0, 64);
}
export function sameCode(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
export const newCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0");

// Enveloppe commune : erreurs propres, pas de cache.
export function route(getSql, fn) {
  return async function handler(req, res) {
    res.setHeader("cache-control", "no-store");
    const sql = getSql();
    if (!sql) return res.status(500).json({ error: "base non configurée" });
    try {
      return await fn(sql, req, res);
    } catch (e) {
      if (e instanceof Bad) return res.status(e.status).json(e.needCode ? { error: e.message, need_code: true } : { error: e.message });
      console.error(e);
      return res.status(500).json({ error: "erreur serveur" });
    }
  };
}

// Infos du rendez-vous propres au type (distance, film…) : seulement les champs prévus.
export function details(type, v) {
  const out = {};
  const src = v && typeof v === "object" && !Array.isArray(v) ? v : {};
  for (const f of type.details) out[f.k] = text(src[f.k], 60, f.label);
  return out;
}

// Lien (cotisation, billets, réservation) : https uniquement, jamais autre chose (pas de javascript:, etc.).
export function payLink(v) {
  const s = text(v, 300, "Lien");
  if (!s) return "";
  let u;
  try { u = new URL(s); } catch { throw new Bad("lien invalide (il doit commencer par https://)"); }
  if (u.protocol !== "https:" || !u.hostname.includes(".") || u.username || u.password)
    throw new Bad("lien invalide (il doit commencer par https://)");
  return u.href;
}
export function euros(v, name) {
  const n = Math.round((Number(String(v ?? "").replace(",", ".")) || 0) * 100) / 100;
  if (!(n >= 0 && n <= 100000)) throw new Bad(`${name} invalide`);
  return n;
}
