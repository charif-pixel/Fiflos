import type { ExtractedDocument } from "./pdf";
import { detectOutline, type OutlineEntry } from "./outline";

/**
 * Propose un découpage d'un cours en vidéos, sans rien supprimer :
 * chaque unité (section, ou chapitre sans sections) devient une ou
 * plusieurs vidéos selon son volume de texte.
 *
 * Ratio mesuré sur le premier vrai cours (droit budgétaire, section 1 du
 * chapitre 2) : environ 0,48 s de vidéo par mot du cours, en gardant
 * toutes les informations.
 */
export const SECONDS_PER_SOURCE_WORD = 0.48;
export const TARGET_SECONDS = 330; // vidéo « standard » ≈ 5 min 30 au maximum

export type PlannedUnit = {
  title: string;
  parents: string[];
  pages: [number, number];
  words: number;
  estimatedSeconds: number;
  videos: number;
};

function wordsOf(s: string) {
  return s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function planVideos(doc: ExtractedDocument, unitLevel = 2): PlannedUnit[] {
  const outline = detectOutline(doc);
  // Position de chaque titre : (page, index de ligne)
  type Pos = OutlineEntry & { line: number };
  const positions: Pos[] = [];
  for (const p of doc.pages) {
    p.text.split("\n").forEach((l, i) => {
      const hit = outline.find((o) => o.page === p.number && o.title === l.trim().replace(/\s+/g, " "));
      if (hit) positions.push({ ...hit, line: i });
    });
  }
  // Unités : titres de niveau <= unitLevel (une section, ou un chapitre/partie sans section).
  const units = positions.filter((p) => p.level <= unitLevel);
  const result: PlannedUnit[] = [];
  units.forEach((u, k) => {
    const next = units[k + 1];
    let words = 0;
    let lastPage = u.page;
    for (const p of doc.pages) {
      if (p.number < u.page || (next && p.number > next.page)) continue;
      const lines = p.text.split("\n");
      const from = p.number === u.page ? u.line : 0;
      const to = next && p.number === next.page ? next.line : lines.length;
      const w = wordsOf(lines.slice(from, to).join(" "));
      if (w > 0) lastPage = p.number;
      words += w;
    }
    // Un titre suivi immédiatement d'un sous-titre (ex. chapitre → section 1) : on le rattache.
    if (words < 60 && next && next.level > u.level) return;
    const parents = positions.filter((p) => p.level < u.level && (p.page < u.page || (p.page === u.page && p.line < u.line))).reduce<string[]>((acc, p) => {
      acc[p.level] = p.title;
      return acc.slice(0, p.level + 1);
    }, []);
    const estimatedSeconds = Math.round(words * SECONDS_PER_SOURCE_WORD);
    result.push({
      title: u.title,
      parents: parents.filter(Boolean),
      pages: [u.page, lastPage],
      words,
      estimatedSeconds,
      videos: Math.max(1, Math.ceil(estimatedSeconds / TARGET_SECONDS)),
    });
  });
  return mergeShortUnits(result);
}

/** Regroupe les unités courtes avec leurs voisines du même chapitre, sans dépasser une vidéo standard. */
const SHORT_SECONDS = 150;
function mergeShortUnits(units: PlannedUnit[]): PlannedUnit[] {
  const chapterOf = (u: PlannedUnit) => u.parents.join(" › ");
  // Introduction courte d'un chapitre : rattachée à la section qui la suit.
  const pending: PlannedUnit[] = [];
  const forward: PlannedUnit[] = [];
  for (const u of units) {
    const intro = pending.pop();
    if (intro && u.parents.includes(intro.title)) {
      forward.push({
        ...u,
        title: `${intro.title} (introduction) + ${u.title}`,
        pages: [intro.pages[0], u.pages[1]],
        words: intro.words + u.words,
        estimatedSeconds: intro.estimatedSeconds + u.estimatedSeconds,
        videos: Math.max(1, Math.ceil((intro.estimatedSeconds + u.estimatedSeconds) / TARGET_SECONDS)),
      });
      continue;
    }
    if (intro) forward.push(intro);
    if (u.estimatedSeconds < SHORT_SECONDS / 2 && /^CHAPITRE/i.test(u.title)) pending.push(u);
    else forward.push(u);
  }
  forward.push(...pending);
  const out: PlannedUnit[] = [];
  for (const u of forward) {
    const prev = out[out.length - 1];
    const canMerge =
      prev &&
      chapterOf(prev) === chapterOf(u) &&
      (u.estimatedSeconds < SHORT_SECONDS || prev.estimatedSeconds < SHORT_SECONDS);
    if (canMerge) {
      const merged = prev.estimatedSeconds + u.estimatedSeconds;
      // une unité très courte rejoint toujours sa voisine ; sinon on reste sous une vidéo standard par morceau
      if (merged <= TARGET_SECONDS || prev.estimatedSeconds < SHORT_SECONDS / 2 || u.estimatedSeconds < SHORT_SECONDS / 2) {
        prev.title = `${prev.title} + ${u.title}`;
        prev.pages = [prev.pages[0], u.pages[1]];
        prev.words += u.words;
        prev.estimatedSeconds = merged;
        prev.videos = Math.max(1, Math.ceil(merged / TARGET_SECONDS));
        continue;
      }
    }
    out.push({ ...u });
  }
  return out;
}
