import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkFidelity, extractNumbers, parseSourceDocument } from "../src/scenario/fidelity";
import { parseScenario, type Scenario } from "../src/scenario/schema";
import { computeTimeline, LEAD_IN } from "../src/scenario/timing";
import { countingText } from "../src/scenes/DataScenes";

const source = readFileSync("courses/photosynthese/cours.md", "utf8");
const raw = JSON.parse(readFileSync("courses/photosynthese/scenario.json", "utf8"));

function load(mutate?: (s: any) => void): Scenario {
  const copy = structuredClone(raw);
  mutate?.(copy);
  const r = parseScenario(copy);
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return r.scenario;
}
const scene = (s: any, id: string) => s.scenes.find((x: any) => x.id === id);

describe("scénario de référence", () => {
  it("est valide et fidèle au cours", () => {
    const report = checkFidelity(load(), source);
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
  });
  it("dure environ 5 minutes (format standard)", () => {
    const { totalSeconds } = computeTimeline(load());
    expect(totalSeconds).toBeGreaterThan(240);
    expect(totalSeconds).toBeLessThan(360);
  });
});

describe("le contrôle de fidélité bloque", () => {
  it("un chiffre inventé", () => {
    const s = load((x) => (scene(x, "air").narration[1].text = "L'air contient environ 80 % de diazote."));
    const r = checkFidelity(s, source);
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.message.includes("« 80 »"))).toBe(true);
  });
  it("une date modifiée", () => {
    const s = load((x) => (scene(x, "histoire").events[1].date = "1774"));
    expect(checkFidelity(s, source).ok).toBe(false);
  });
  it("une définition reformulée", () => {
    const s = load((x) => (scene(x, "definition").definition = "La photosynthèse est la respiration des plantes."));
    const r = checkFidelity(s, source);
    expect(r.errors.some((e) => e.message.includes("mot pour mot"))).toBe(true);
  });
  it("un passage source inventé", () => {
    const s = load((x) => scene(x, "phases").source.excerpts.push("La phase sombre a lieu uniquement la nuit."));
    expect(checkFidelity(s, source).ok).toBe(false);
  });
  it("un exemple fictif non annoncé", () => {
    const s = load((x) => (scene(x, "exemple").narration[0].text = "Une plante est placée dans une pièce sans aucune lumière."));
    const r = checkFidelity(s, source);
    expect(r.errors.some((e) => e.message.includes("exemple fictif"))).toBe(true);
  });
  it("une page qui n'existe pas", () => {
    const s = load((x) => (scene(x, "air").source.pages = [9]));
    expect(checkFidelity(s, source).ok).toBe(false);
  });
  it("signale un nom propre extérieur au cours", () => {
    const s = load((x) => (scene(x, "histoire").narration[0].text = "Ton cours cite les travaux de Lavoisier et d'autres."));
    const r = checkFidelity(s, source);
    expect(r.warnings.some((w) => w.message.includes("Lavoisier"))).toBe(true);
  });
});

describe("outils", () => {
  it("découpe les pages", () => {
    const d = parseSourceDocument(source);
    expect([...d.pages.keys()]).toEqual([1, 2, 3, 4]);
  });
  it("normalise les décimales", () => {
    expect(extractNumbers("0,04 % et C_6H_{12}O_6")).toEqual(["0.04", "6", "12", "6"]);
  });
  it("le compteur finit sur le texte exact du cours", () => {
    expect(countingText("0,04 %", 1)).toBe("0,04 %");
    expect(countingText("78 %", 0.5)).toBe("39 %");
  });
  it("synchronise : le repère k démarre au début du segment k", () => {
    const t = computeTimeline(load());
    const s = t.scenes[0];
    expect(s.segments[0].from).toBe(LEAD_IN);
    expect(s.segments[1].from).toBeGreaterThan(s.segments[0].from + s.segments[0].duration);
  });
  it("utilise la durée réelle de l'audio quand elle est connue", () => {
    const s = load((x) => (x.scenes[0].narration[0].audio = { src: "a.mp3", durationMs: 10000 }));
    expect(computeTimeline(s).scenes[0].segments[0].duration).toBe(300);
  });
  it("refuse un repère qui ne correspond à aucune phrase", () => {
    const copy = structuredClone(raw);
    scene(copy, "air").stats[0].cue = 42;
    expect(parseScenario(copy).ok).toBe(false);
  });
});

import { subtitleChunks } from "../src/components/SceneShell";
describe("sous-titres", () => {
  it("découpe les phrases longues sans perdre de mots", () => {
    const t = "Retiens : avec les douzièmes, les administrations reçoivent chaque mois le douzième de leur dotation de l'année précédente. Et les lois rectificatives sont obligatoirement soumises à la ratification du Parlement.";
    const c = subtitleChunks(t, 110);
    expect(c.length).toBeGreaterThan(1);
    expect(c.every((x) => x.length <= 110)).toBe(true);
    expect(c.join(" ")).toBe(t);
  });
});
describe("sous-titres (coupes)", () => {
  it("ne finit pas un morceau sur un petit mot", () => {
    const t = "Retiens : avec les douzièmes, les administrations reçoivent chaque mois le douzième de leur dotation de l'année précédente. Et les lois rectificatives sont obligatoirement soumises à la ratification du Parlement.";
    for (const c of subtitleChunks(t, 110)) expect(c).not.toMatch(/\s(de|la|le|du|leur)$/);
  });
});
