// Construction du site en ligne : la page est compactée et brouillée (une seule ligne,
// sans commentaires, noms internes raccourcis) avant d'être publiée dans public/.
// Le code lisible reste dans index.html, à la racine du dépôt.
import fs from "node:fs";
import { minify } from "html-minifier-terser";

const src = fs.readFileSync("index.html", "utf8");
const out = await minify(src, {
  collapseWhitespace: true,
  removeComments: true,
  minifyCSS: true,
  minifyJS: { compress: { passes: 2, drop_console: true }, mangle: true, format: { comments: false } },
});
fs.mkdirSync("public", { recursive: true });
fs.writeFileSync("public/index.html", out);
fs.copyFileSync("logo.webp", "public/logo.webp");
console.log(`index.html : ${Buffer.byteLength(src)} -> ${Buffer.byteLength(out)} octets`);
