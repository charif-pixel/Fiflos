import type { ExtractedDocument } from "./pdf";

export type OutlineEntry = { level: number; page: number; title: string };

/** Repère les titres usuels des cours francophones (parties, chapitres, sections…). */
const LEVELS: [RegExp, number][] = [
  [/^(PREMI[ÈE]RE|DEUXI[ÈE]ME|TROISI[ÈE]ME|QUATRI[ÈE]ME)\s+PARTIE\b|^PARTIE\s+[IVX\d]+/i, 0],
  [/^(INTRODUCTION|CONCLUSION)\s+G[ÉE]N[ÉE]RALE\b/i, 0],
  // « Conclusion » seule : conclusion d'une section, rattachée à celle-ci
  [/^(INTRODUCTION|CONCLUSION)\s*:?\s*$/i, 3],
  [/^CHAPITRE\s*[IVX\d]+/i, 1],
  [/^SECTION\s*[IVX\d]+/i, 2],
  [/^PARAGRAPHE\s*[IVX\d]+/i, 3],
];

export function detectOutline(doc: ExtractedDocument): OutlineEntry[] {
  const out: OutlineEntry[] = [];
  for (const p of doc.pages) {
    for (const line of p.text.split("\n")) {
      const l = line.trim();
      const hit = LEVELS.find(([re]) => re.test(l));
      if (hit) out.push({ level: hit[1], page: p.number, title: l.replace(/\s+/g, " ") });
    }
  }
  return out;
}
