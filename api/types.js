// Liste publique des types de sortie (aucune donnée privée).
import { publicTypes } from "./_types.js";

export default function handler(req, res) {
  res.setHeader("cache-control", "public, max-age=300");
  if (req.method !== "GET") return res.status(405).json({ error: "méthode non autorisée" });
  return res.status(200).json({ types: publicTypes() });
}
