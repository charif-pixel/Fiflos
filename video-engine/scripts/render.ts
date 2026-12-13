/**
 * Rend la vidéo MP4 d'un cours :
 *   npm run render -- courses/photosynthese [--portrait] [--theme=savane] [--frames=0-299]
 * Le rendu est refusé si le contrôle de fidélité échoue.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { validateCourseDir } from "./validate-scenario";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--")) ?? "courses/photosynthese";
const flag = (name: string) => args.find((a) => a.startsWith(`--${name}`))?.split("=")[1] ?? (args.includes(`--${name}`) ? "true" : undefined);

const result = validateCourseDir(dir);
if (!result.ok || !result.scenario) {
  console.error("Rendu refusé : le scénario n'est pas valide ou n'est pas fidèle au cours. Lancez `npm run validate` pour le détail.");
  process.exit(1);
}
const scenario = structuredClone(result.scenario);
if (flag("portrait")) scenario.meta.orientation = "portrait";
const theme = flag("theme");
if (theme) scenario.meta.theme = theme as typeof scenario.meta.theme;

const frames = flag("frames")?.split("-").map(Number) as [number, number] | undefined;
const outDir = resolve("out");
mkdirSync(outDir, { recursive: true });
const name = `${dir.split("/").filter(Boolean).pop()!.replace(/\.json$/, "")}-${scenario.meta.orientation}-${scenario.meta.theme}${frames ? `-${frames.join("_")}` : ""}.mp4`;
const output = join(outDir, name);

const started = Date.now();
const serveUrl = await bundle({ entryPoint: resolve("src/index.ts") });
const inputProps = { scenario };
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE ?? null;
const composition = await selectComposition({ serveUrl, id: "CourseVideo", inputProps, browserExecutable });
let last = -1;
await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  crf: 20,
  outputLocation: output,
  inputProps,
  browserExecutable,
  frameRange: frames ?? null,
  concurrency: Number(process.env.RENDER_CONCURRENCY ?? 4),
  // Licence Remotion : "free-license" tant que l'entreprise y est éligible,
  // sinon la clé de la licence entreprise (variable d'environnement).
  licenseKey: process.env.REMOTION_LICENSE_KEY ?? "free-license",
  onProgress: ({ progress }) => {
    const pct = Math.floor(progress * 100);
    if (pct % 5 === 0 && pct !== last) {
      last = pct;
      console.log(`Rendu : ${pct} %`);
    }
  },
});
const seconds = (Date.now() - started) / 1000;
writeFileSync(join(outDir, `${name}.json`), JSON.stringify({ output, seconds, frames: composition.durationInFrames, fps: composition.fps }, null, 2));
console.log(`✓ Vidéo : ${output} (${(composition.durationInFrames / composition.fps).toFixed(1)} s de vidéo, rendue en ${seconds.toFixed(0)} s)`);
