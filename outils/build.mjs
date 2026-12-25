// Construction du site en ligne : la page est compactée et brouillée (une seule ligne,
// sans commentaires, noms internes raccourcis) avant d'être publiée dans public/.
// Le code lisible reste dans index.html, à la racine du dépôt.
import fs from "node:fs";
import { minify } from "html-minifier-terser";
import { minify as minJs } from "terser";

import crypto from "node:crypto";
// Langues : un fichier par langue (public/i18n/en.js, ar.js, zh.js), chargé seulement si on la choisit.
const dico = JSON.parse(fs.readFileSync("i18n/dictionnaire.json", "utf8"));
const motifs = fs.readFileSync("i18n/motifs.js", "utf8");
const langues = { en: 0, ar: 1, zh: 2 };
fs.mkdirSync("public/i18n", { recursive: true });
let empreinte = crypto.createHash("sha1");
for (const [l, i] of Object.entries(langues)) {
  const d = {}; for (const k in dico) d[k] = dico[k][i];
  const code = `(()=>{Object.assign(I18N.${l},${JSON.stringify(d)});\n${motifs}\n})();`;
  const petit = (await minJs(code, { compress: true, mangle: true })).code;
  fs.writeFileSync(`public/i18n/${l}.js`, petit);
  empreinte.update(petit);
}
const versionLangues = empreinte.digest("hex").slice(0, 10);
const src = fs.readFileSync("index.html", "utf8").replace("__I18N_V__", versionLangues);
const out = await minify(src, {
  collapseWhitespace: true,
  removeComments: true,
  minifyCSS: true,
  minifyJS: { compress: { passes: 2, drop_console: true }, mangle: true, format: { comments: false } },
});
fs.mkdirSync("public", { recursive: true });
fs.writeFileSync("public/index.html", out);
fs.copyFileSync("logo.webp", "public/logo.webp");
// PWA : manifeste, service worker et icônes de l'appli
fs.copyFileSync("pwa/manifest.webmanifest", "public/manifest.webmanifest");
fs.copyFileSync("pwa/sw.js", "public/sw.js");
fs.mkdirSync("public/icones", { recursive: true });
for (const f of fs.readdirSync("pwa/icones")) fs.copyFileSync(`pwa/icones/${f}`, `public/icones/${f}`);
console.log(`index.html : ${Buffer.byteLength(src)} -> ${Buffer.byteLength(out)} octets`);
