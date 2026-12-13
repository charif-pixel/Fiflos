/**
 * Vérifie un scénario avant rendu :
 *   npm run validate -- courses/photosynthese
 * Le dossier doit contenir `cours.md` (texte du document, avec « --- page N --- »)
 * et `scenario.json`. Code de sortie 1 si une erreur de fidélité est trouvée.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseScenario } from "../src/scenario/schema";
import { checkFidelity } from "../src/scenario/fidelity";
import { computeTimeline } from "../src/scenario/timing";

export function validateCourseDir(target: string) {
  const isFile = target.endsWith(".json");
  const dir = isFile ? dirname(target) : target;
  const raw = JSON.parse(readFileSync(isFile ? target : join(dir, "scenario.json"), "utf8"));
  const parsed = parseScenario(raw);
  if (!parsed.ok) return { ok: false as const, schemaErrors: parsed.errors };
  const source = readFileSync(join(dir, "cours.md"), "utf8");
  const report = checkFidelity(parsed.scenario, source);
  return { ok: report.ok, scenario: parsed.scenario, report, timeline: computeTimeline(parsed.scenario) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] ?? "courses/photosynthese";
  const r = validateCourseDir(dir);
  if ("schemaErrors" in r) {
    console.error("✗ Scénario invalide :");
    for (const e of r.schemaErrors ?? []) console.error("  -", e);
    process.exit(1);
  }
  const { report, timeline, scenario } = r;
  const fmt = (s: number) => `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")} s`;
  console.log(`Scénario « ${scenario!.meta.title} » : ${scenario!.scenes.length} scènes, durée ${fmt(timeline!.totalSeconds)}`);
  for (const s of timeline!.scenes) {
    const sc = scenario!.scenes.find((x) => x.id === s.id)!;
    console.log(`  ${fmt(s.startFrame / 30).padEnd(12)} ${sc.type.padEnd(13)} ${s.id.padEnd(16)} p. ${sc.source.pages.join(",")}`);
  }
  for (const w of report!.warnings) console.warn(`⚠ ${w.sceneId ? `[${w.sceneId}] ` : ""}${w.message}`);
  for (const e of report!.errors) console.error(`✗ ${e.sceneId ? `[${e.sceneId}] ` : ""}${e.message}`);
  console.log(report!.ok ? "✓ Contrôle de fidélité réussi." : `✗ ${report!.errors.length} erreur(s) de fidélité : rendu bloqué.`);
  process.exit(report!.ok ? 0 : 1);
}
