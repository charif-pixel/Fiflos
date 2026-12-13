import { computeTimeline, FORMAT_RANGES } from "./timing";
import type { Scenario, Scene } from "./schema";

/**
 * Contrôle de fidélité déterministe (sans IA) entre un scénario et le texte
 * du document importé. Il ne remplace pas la relecture par l'IA prévue en
 * phase 2, mais il attrape de façon certaine les écarts vérifiables :
 *  - passages « originaux » absents du cours,
 *  - définitions qui ne sont pas recopiées mot pour mot,
 *  - chiffres et dates qui n'existent pas dans le cours,
 *  - noms propres inconnus du cours,
 *  - exemples fictifs non annoncés dans la narration.
 * Les erreurs bloquent le rendu ; les avertissements demandent une relecture.
 */

export type FidelityIssue = { level: "error" | "warning"; sceneId?: string; message: string };
export type FidelityReport = { ok: boolean; errors: FidelityIssue[]; warnings: FidelityIssue[] };

export type SourceDocument = { fullText: string; pages: Map<number, string> };

const PAGE_MARKER = /^-{3}\s*page\s+(\d+)\s*-{3}\s*$/gim;

/** Le texte source utilise des marqueurs « --- page N --- » (produits par l'extraction en phase 2). */
export function parseSourceDocument(text: string): SourceDocument {
  const pages = new Map<number, string>();
  const markers = [...text.matchAll(PAGE_MARKER)];
  if (markers.length === 0) {
    pages.set(1, text);
  } else {
    markers.forEach((m, i) => {
      const start = m.index! + m[0].length;
      const end = i + 1 < markers.length ? markers[i + 1].index! : text.length;
      pages.set(Number(m[1]), text.slice(start, end));
    });
  }
  return { fullText: text.replace(PAGE_MARKER, " "), pages };
}

export function normalize(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[’‘`]/g, "'")
    .replace(/[«»“”]/g, '"')
    .replace(/[  ]/g, " ")
    .replace(/[*_#>]/g, " ") // balisage markdown du document source
    .replace(/\s+/g, " ")
    // espaces parasites des PDF : « 1997 , », « 2014- 336 », « ( 01 ) »
    .replace(/\s+([,.;:!?)\]"])/g, "$1")
    .replace(/([(\["])\s+/g, "$1")
    .replace(/(\p{L}|\d)-\s+/gu, "$1-")
    .trim()
    .toLowerCase();
}

/** Sans accents : « État » et « Etat » sont le même mot pour la recherche de noms propres. */
function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "");
}

/** Extrait les nombres (« 0,04 », « 1779 », « 21 ») en normalisant la virgule décimale. */
export function extractNumbers(s: string): string[] {
  const cleaned = s.replace(/[_^]/g, "");
  return [...cleaned.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0].replace(",", "."));
}

const STOP_CAPS = new Set(
  "Le La Les Un Une Des Du De Et En Au Aux Ce Cette Ces Il Elle Ils Elles On Nous Vous Je Tu Dans Pour Par Sur Avec Sans Mais Ou Donc Or Ni Car Quand Comme Si Alors Ainsi Enfin Puis Ensuite Retenez Retiens Imaginons Imaginez Voici Voilà Exemple Question Réponse Bonne Vrai Faux Résumé Source Chapitre Page Oui Non Quelle Quel Quels Quelles Qui Que Quoi Pourquoi Comment Où Tout Tous Toute Toutes Chaque Première Premier Deuxième Troisième Dernière Dernier Selon Maintenant Rappelle Rappelez Regardons Voyons Observe Observons Attention Notre Votre Ton Ta Tes Son Sa Ses Leur Leurs Cela Ceci Ça Vidéo Bonjour Bravo Récapitulons Rendez-vous Dernière Passons Commençons Concrètement Rappel Petit".split(
    " ",
  ),
);

/** Mots à majuscule hors début de phrase : candidats « noms propres ». */
export function properNounCandidates(s: string): string[] {
  const out: string[] = [];
  for (const sentence of s.split(/(?<=[.!?:;])\s+|\n+/)) {
    const words = sentence.split(/\s+/).filter(Boolean);
    words.forEach((raw, i) => {
      const w = raw.replace(/^[^\p{L}]+|[^\p{L}-]+$/gu, "");
      if (i === 0 || w.length < 2) return;
      if (/^\p{Lu}[\p{Ll}-]+$/u.test(w) && !STOP_CAPS.has(w)) out.push(w);
    });
  }
  return out;
}

/** Tout le texte d'une scène que l'étudiant entend ou voit. */
export function sceneTexts(scene: Scene): { spoken: string[]; shown: string[] } {
  const spoken = scene.narration.map((n) => n.text);
  const shown: string[] = [];
  switch (scene.type) {
    case "title":
      shown.push(scene.title, scene.subtitle ?? "", scene.kicker ?? "");
      break;
    case "text":
      shown.push(scene.heading, ...scene.paragraphs.map((p) => p.text));
      break;
    case "definition":
      shown.push(scene.term, scene.definition, scene.note ?? "");
      break;
    case "diagram":
      shown.push(scene.heading, scene.center, ...scene.nodes.flatMap((n) => [n.label, n.detail ?? ""]));
      break;
    case "timeline":
      shown.push(scene.heading, ...scene.events.flatMap((e) => [e.date, e.label, e.detail ?? ""]));
      break;
    case "statistics":
      shown.push(scene.heading, ...scene.stats.flatMap((s) => [s.display, s.label]));
      break;
    case "comparison":
      shown.push(scene.heading, scene.left, scene.right, ...scene.rows.flatMap((r) => [r.criterion, r.left, r.right]));
      break;
    case "formula":
      shown.push(scene.heading, scene.formula, ...scene.legend.flatMap((l) => [l.symbol, l.meaning]));
      break;
    case "process":
      shown.push(scene.heading, ...scene.steps.flatMap((s) => [s.label, s.detail ?? ""]));
      break;
    case "illustration":
      shown.push(scene.heading, scene.caption ?? "", ...scene.labels.map((l) => l.text));
      break;
    case "quiz":
      shown.push(scene.question, ...scene.options, scene.explanation);
      break;
    case "summary":
      shown.push(scene.heading, ...scene.points.map((p) => p.text));
      break;
  }
  return { spoken, shown: shown.filter(Boolean) };
}

const FICTION_SIGNALS = /(exemple (fictif|inventé|imaginaire)|imaginons|imagine[zs]?|supposons|prenons un exemple)/i;
const ANALOGY_SIGNALS = /(comme si|c'est un peu comme|on peut comparer|imagine[zs]?|comme une?|tel(le)? une?)/i;

export function checkFidelity(scenario: Scenario, sourceText: string): FidelityReport {
  const doc = parseSourceDocument(sourceText);
  const normDoc = normalize(doc.fullText);
  const docNumbers = new Set(extractNumbers(doc.fullText));
  const docLower = fold(normDoc);
  const issues: FidelityIssue[] = [];
  const err = (sceneId: string | undefined, message: string) => issues.push({ level: "error", sceneId, message });
  const warn = (sceneId: string | undefined, message: string) => issues.push({ level: "warning", sceneId, message });

  for (const scene of scenario.scenes) {
    const id = scene.id;

    // 1. Passages originaux : doivent exister tels quels, à la page indiquée.
    for (const ex of scene.source.excerpts) {
      const n = normalize(ex);
      if (!normDoc.includes(n)) {
        err(id, `Passage introuvable dans le cours : « ${ex.slice(0, 90)}… »`);
        continue;
      }
      const declared = [...scene.source.pages].sort((a, b) => a - b);
      const joined = normalize(declared.map((p) => doc.pages.get(p) ?? "").join(" "));
      const onDeclaredPage = declared.some((p) => normalize(doc.pages.get(p) ?? "").includes(n)) || joined.includes(n);
      if (doc.pages.size > 1 && !onDeclaredPage) {
        warn(id, `Le passage « ${ex.slice(0, 60)}… » n'est pas sur la/les page(s) ${scene.source.pages.join(", ")}.`);
      }
    }
    for (const p of scene.source.pages) {
      if (doc.pages.size > 1 && !doc.pages.has(p)) err(id, `La page ${p} n'existe pas dans le document.`);
    }

    // 2. Définitions : recopiées mot pour mot.
    if (scene.type === "definition" && !normDoc.includes(normalize(scene.definition))) {
      err(id, `La définition de « ${scene.term} » n'est pas recopiée mot pour mot depuis le cours.`);
    }

    // 3. Reformulations : la phrase d'origine doit venir du cours.
    for (const r of scene.reformulations) {
      if (!normDoc.includes(normalize(r.original))) {
        err(id, `Reformulation : la phrase d'origine « ${r.original.slice(0, 70)}… » n'est pas dans le cours.`);
      }
    }

    // 4. Chiffres et dates : tous présents dans le cours (sauf exemples fictifs déclarés).
    const { spoken, shown } = sceneTexts(scene);
    const fictionText = scene.fictionalExamples.join(" ");
    const fictionNumbers = new Set(extractNumbers(fictionText));
    for (const text of [...spoken, ...shown]) {
      for (const num of extractNumbers(text)) {
        if (!docNumbers.has(num) && !fictionNumbers.has(num)) {
          err(id, `Le nombre « ${num} » n'apparaît pas dans le cours (texte : « ${text.slice(0, 70)}… »).`);
        }
      }
    }

    // 5. Noms propres : doivent apparaître dans le cours.
    const fictionLower = fold(normalize(fictionText));
    for (const text of [...spoken, ...shown]) {
      for (const name of properNounCandidates(text)) {
        const n = fold(normalize(name));
        if (!docLower.includes(n) && !fictionLower.includes(n)) {
          warn(id, `Nom propre ou terme « ${name} » absent du cours : à vérifier.`);
        }
      }
    }

    // 6. Exemples fictifs et analogies : annoncés comme tels dans la narration.
    const allSpoken = spoken.join(" ");
    if (scene.fictionalExamples.length > 0 && !FICTION_SIGNALS.test(allSpoken)) {
      err(id, "Un exemple fictif est déclaré mais la narration ne l'annonce pas comme tel (ex. « Imaginons… », « exemple fictif »).");
    }
    if (scene.analogies.length > 0 && !ANALOGY_SIGNALS.test(allSpoken)) {
      warn(id, "Une analogie est déclarée mais la narration ne la présente pas clairement comme une comparaison.");
    }

    // 7. Quiz : la bonne réponse doit être justifiée par le cours.
    if (scene.type === "quiz") {
      const answer = normalize(scene.options[scene.answerIndex]);
      if (!normDoc.includes(answer)) {
        warn(id, `La bonne réponse du quiz « ${scene.options[scene.answerIndex]} » n'apparaît pas telle quelle dans le cours.`);
      }
    }
  }

  // 8. Durée cohérente avec le format choisi.
  const { totalSeconds } = computeTimeline(scenario);
  const [min, max] = FORMAT_RANGES[scenario.meta.format];
  if (totalSeconds < min || totalSeconds > max) {
    warn(undefined, `Durée estimée ${Math.round(totalSeconds)} s hors de la plage du format « ${scenario.meta.format} » (${min}–${max} s).`);
  }

  const errors = issues.filter((i) => i.level === "error");
  return { ok: errors.length === 0, errors, warnings: issues.filter((i) => i.level === "warning") };
}
