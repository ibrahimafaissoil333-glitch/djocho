// =====================================================================
//  FONCTION SERVEUR VERCEL : le lien entre la page DJOCHO et la base Neon.
//  Elle tourne sur les serveurs de Vercel, jamais dans le navigateur :
//  l'adresse secrète de la base (DATABASE_URL) reste dans les variables
//  d'environnement de Vercel et n'est écrite dans aucun fichier.
// =====================================================================
import { neon } from "@neondatabase/serverless";

const CATS = ["VIANDE ET GRILLADES", "DESSERT", "COTISATION", "ACCOMPAGNEMENT", "BOISSON", "MATÉRIEL"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

class Bad extends Error {}
const text = (v, max, name, required = false) => {
  const s = typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
  if (required && !s) throw new Bad(`${name} manquant`);
  if (s.length > max) throw new Bad(`${name} trop long (${max} caractères max)`);
  return s;
};
const uuid = (v) => {
  if (typeof v !== "string" || !UUID.test(v)) throw new Bad("identifiant invalide");
  return v;
};
const image = (v, maxLen) => {
  if (typeof v !== "string" || !IMG.test(v)) throw new Bad("image invalide");
  if (v.length > maxLen) throw new Bad("image trop lourde");
  return v;
};

// Toute écriture augmente le numéro de version : les navigateurs
// savent ainsi qu'il faut recharger la liste.
const bump = (sql) => sql`update djocho_rev set rev = rev + 1 where id = 1`;

async function snapshot(sql) {
  const [r, items, people, evRows] = await sql.transaction([
    sql`select rev from djocho_rev where id = 1`,
    sql`select id, categorie, nom, quantite, montant::float8 as montant, valide, checked_by,
               photo is not null as has_photo, extract(epoch from updated_at)::bigint::text as photo_v
          from djocho_items order by created_at, id`,
    sql`select id, nom, accompagnants from djocho_participants order by created_at, id`,
    sql`select titre, date_event, lieu, infos, logo is not null as has_logo,
               extract(epoch from updated_at)::bigint::text as logo_v
          from djocho_event where id = 1`,
  ]);
  return { rev: Number(r[0].rev), items, participants: people, event: evRows[0] };
}

async function write(sql, b) {
  switch (b.action) {
    case "addItem": {
      if (!CATS.includes(b.categorie)) throw new Bad("catégorie inconnue");
      const nom = text(b.nom, 120, "Nom", true);
      const n = await sql`select count(*)::int as n from djocho_items`;
      if (n[0].n >= 500) throw new Bad("liste pleine (500 lignes max)");
      return [sql`insert into djocho_items (categorie, nom) values (${b.categorie}, ${nom})`];
    }
    case "toggleItem": {
      const id = uuid(b.id);
      const by = b.valide ? text(b.by, 40, "Prénom", true) : "";
      return [sql`update djocho_items set valide = ${!!b.valide}, checked_by = ${by}, updated_at = now() where id = ${id}`];
    }
    case "updateItem": {
      const id = uuid(b.id);
      const nom = text(b.nom, 120, "Nom", true);
      const quantite = text(b.quantite, 60, "Quantité");
      const montant = Math.round((Number(b.montant) || 0) * 100) / 100;
      if (montant < 0 || montant > 100000) throw new Bad("montant invalide");
      return [sql`update djocho_items set nom = ${nom}, quantite = ${quantite}, montant = ${montant}, updated_at = now() where id = ${id}`];
    }
    case "deleteItem":
      return [sql`delete from djocho_items where id = ${uuid(b.id)}`];
    case "setPhoto":
      return [sql`update djocho_items set photo = ${image(b.photo, 400000)}, updated_at = now() where id = ${uuid(b.id)}`];
    case "addParticipant": {
      const nom = text(b.nom, 40, "Prénom", true);
      const acc = Math.max(0, Math.min(50, parseInt(b.accompagnants, 10) || 0));
      const n = await sql`select count(*)::int as n from djocho_participants`;
      if (n[0].n >= 200) throw new Bad("trop de participants (200 max)");
      return [sql`insert into djocho_participants (nom, accompagnants) values (${nom}, ${acc})`];
    }
    case "deleteParticipant":
      return [sql`delete from djocho_participants where id = ${uuid(b.id)}`];
    case "updateEvent": {
      const titre = text(b.titre, 80, "Titre") || "DJOCHO";
      const date = text(b.date_event, 40, "Date");
      if (date && isNaN(new Date(date))) throw new Bad("date invalide");
      return [sql`update djocho_event set titre = ${titre}, date_event = ${date},
                  lieu = ${text(b.lieu, 120, "Lieu")}, infos = ${text(b.infos, 500, "Message")},
                  updated_at = now() where id = 1`];
    }
    case "setLogo":
      return [sql`update djocho_event set logo = ${image(b.logo, 200000)}, updated_at = now() where id = 1`];
    default:
      throw new Bad("action inconnue");
  }
}

export function makeHandler(getSql) {
  return async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  const sql = getSql();
  if (!sql) return res.status(500).json({ error: "base non configurée" });

  try {
    if (req.method === "GET") {
      const q = req.query || {};
      if (q.photo) {
        const r = await sql`select photo from djocho_items where id = ${uuid(q.photo)}`;
        return res.status(200).json({ data: r[0] ? r[0].photo : null });
      }
      if (q.logo) {
        const r = await sql`select logo from djocho_event where id = 1`;
        return res.status(200).json({ data: r[0] ? r[0].logo : null });
      }
      const known = Number(q.rev);
      if (Number.isFinite(known) && known >= 0) {
        const r = await sql`select rev from djocho_rev where id = 1`;
        if (Number(r[0].rev) === known) return res.status(200).json({ rev: known, changed: false });
      }
      return res.status(200).json(await snapshot(sql));
    }

    if (req.method === "POST") {
      let b = req.body;
      if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = null; } }
      if (!b || typeof b !== "object") return res.status(400).json({ error: "requête invalide" });
      const queries = await write(sql, b);
      await sql.transaction([...queries, bump(sql)]);
      return res.status(200).json({ ok: true });
    }

    res.setHeader("allow", "GET, POST");
    return res.status(405).json({ error: "méthode non autorisée" });
  } catch (e) {
    if (e instanceof Bad) return res.status(400).json({ error: e.message });
    console.error(e);
    return res.status(500).json({ error: "erreur serveur" });
  }
}
}

export default makeHandler(() => (process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null));
