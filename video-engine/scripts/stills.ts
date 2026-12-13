/** Rend une image fixe au milieu de chaque scène (contrôle visuel rapide). */
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { validateCourseDir } from "./validate-scenario";

const dir = process.argv[2] ?? "courses/photosynthese";
const orientation = process.argv.includes("--portrait") ? "portrait" : "landscape";
const theme = process.argv.find((a) => a.startsWith("--theme="))?.split("=")[1];
const r = validateCourseDir(dir);
if (!r.scenario) process.exit(1);
const scenario = structuredClone(r.scenario);
scenario.meta.orientation = orientation;
if (theme) scenario.meta.theme = theme as never;
const serveUrl = await bundle({ entryPoint: resolve("src/index.ts") });
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE ?? null;
const composition = await selectComposition({ serveUrl, id: "CourseVideo", inputProps: { scenario }, browserExecutable });
const out = resolve("out/stills", `${dir.split("/").filter(Boolean).pop()!.replace(/\.json$/, "")}-${orientation}-${scenario.meta.theme}`);
mkdirSync(out, { recursive: true });
for (const s of r.timeline!.scenes) {
  const last = s.segments[s.segments.length - 1];
  const frame = s.startFrame + last.from + Math.floor(last.duration * 0.8);
  await renderStill({ composition, serveUrl, frame, output: `${out}/${s.id}.jpeg`, imageFormat: "jpeg", inputProps: { scenario }, browserExecutable, scale: 0.5, licenseKey: "free-license" });
  console.log("✓", s.id, frame);
}
