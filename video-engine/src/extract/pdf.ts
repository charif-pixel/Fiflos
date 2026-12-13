/**
 * Extraction du texte d'un PDF, page par page, avec marqueurs « --- page N --- ».
 * C'est ce texte qui sert de source de vérité au contrôle de fidélité.
 */
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export type ExtractedPage = { number: number; text: string; words: number };
export type ExtractedDocument = { pages: ExtractedPage[]; warnings: string[] };

type TextItem = { str: string; transform: number[]; hasEOL?: boolean; height?: number };

/** Mots de moins que ce seuil sur une page A4 : probablement une page scannée (image). */
const SCANNED_THRESHOLD = 15;

export async function extractPdf(data: Uint8Array): Promise<ExtractedDocument> {
  const doc = await getDocument({ data, useSystemFonts: false }).promise;
  const pages: ExtractedPage[] = [];
  const warnings: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const items = (content.items as TextItem[]).filter((i) => typeof i.str === "string");

    // Regroupe les fragments en lignes selon leur position verticale.
    const lines: { y: number; parts: { x: number; s: string }[] }[] = [];
    for (const it of items) {
      if (!it.str) continue;
      const x = it.transform[4];
      const y = it.transform[5];
      const tol = Math.max(2, (it.height ?? 10) * 0.4);
      let line = lines.find((l) => Math.abs(l.y - y) <= tol);
      if (!line) {
        line = { y, parts: [] };
        lines.push(line);
      }
      line.parts.push({ x, s: it.str });
    }
    lines.sort((a, b) => b.y - a.y);
    let textLines = lines
      .map((l) =>
        l.parts
          .sort((a, b) => a.x - b.x)
          .map((p) => p.s)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim(),
      )
      .filter(Boolean);

    // Retire le numéro de page imprimé (ligne ne contenant que ce numéro).
    textLines = textLines.filter((l, i) => !(l === String(n) && (i === textLines.length - 1 || i === 0)));

    const text = textLines.join("\n");
    const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    if (words < SCANNED_THRESHOLD) {
      warnings.push(`Page ${n} : très peu de texte (${words} mots). Page de titre, page vide ou page scannée (reconnaissance de texte nécessaire).`);
    }
    pages.push({ number: n, text, words });
  }
  await doc.cleanup?.();
  return { pages, warnings };
}

/** Texte source au format attendu par le contrôle de fidélité. */
export function toSourceText(doc: ExtractedDocument, pageRange?: [number, number]): string {
  return doc.pages
    .filter((p) => !pageRange || (p.number >= pageRange[0] && p.number <= pageRange[1]))
    .map((p) => `--- page ${p.number} ---\n\n${p.text}\n`)
    .join("\n");
}
