/** Propose un découpage en vidéos : npm run plan -- cours.pdf */
import { readFileSync } from "node:fs";
import { extractPdf } from "../src/extract/pdf";
import { planVideos } from "../src/extract/plan";

const doc = await extractPdf(new Uint8Array(readFileSync(process.argv[2])));
const plan = planVideos(doc);
const fmt = (s: number) => `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`;
let total = 0;
let videos = 0;
for (const u of plan) {
  total += u.estimatedSeconds;
  videos += u.videos;
  console.log(`p.${u.pages[0]}–${u.pages[1]}`.padEnd(9), `${u.words} mots`.padEnd(10), `≈ ${fmt(u.estimatedSeconds)}`.padEnd(13), `${u.videos} vidéo(s)`.padEnd(11), u.title);
}
console.log(`\nTotal : ≈ ${fmt(total)} de vidéo, ${videos} vidéos (aucune information supprimée).`);
