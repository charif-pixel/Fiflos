/**
 * Extrait le texte d'un document importé :
 *   npm run extract -- chemin/vers/cours.pdf dossier-de-sortie
 * Produit `cours.md` (texte avec marqueurs de pages) et `structure.json`
 * (titres repérés et volume par page) dans le dossier de sortie.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { extractPdf, toSourceText } from "../src/extract/pdf";
import { detectOutline } from "../src/extract/outline";

const [input, outDir] = process.argv.slice(2);
if (!input || !outDir) {
  console.error("Usage : npm run extract -- fichier.pdf dossier-de-sortie");
  process.exit(1);
}
if (!input.toLowerCase().endsWith(".pdf")) {
  console.error("Pour l'instant, seul le PDF est pris en charge (DOCX et PPTX arrivent en phase 2).");
  process.exit(1);
}
const doc = await extractPdf(new Uint8Array(readFileSync(input)));
const text = toSourceText(doc);
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "cours.md"), text);
const outline = detectOutline(doc);
const sha256 = createHash("sha256").update(text).digest("hex");
writeFileSync(join(outDir, "structure.json"), JSON.stringify({ sha256, pages: doc.pages.map((p) => ({ page: p.number, words: p.words })), outline, warnings: doc.warnings }, null, 2));
const total = doc.pages.reduce((s, p) => s + p.words, 0);
console.log(`✓ ${doc.pages.length} pages, ${total} mots extraits → ${join(outDir, "cours.md")}`);
for (const w of doc.warnings) console.warn("⚠", w);
for (const o of outline) console.log(`${"  ".repeat(o.level)}p.${String(o.page).padEnd(3)} ${o.title}`);
