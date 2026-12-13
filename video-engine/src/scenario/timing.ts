import type { NarrationSegment, Scenario, Scene } from "./schema";

/**
 * Minutage de la vidéo.
 *
 * Chaque scène est découpée en segments de narration. Un élément visuel lié au
 * repère `cue: k` apparaît au début du segment k : c'est ce qui synchronise la
 * voix et l'image. Sans audio (phase 1), la durée d'un segment est estimée à
 * partir du nombre de mots ; avec l'audio réel (phase 3), la durée mesurée du
 * fichier remplace l'estimation, sans rien changer d'autre.
 */

export const FPS = 30;
export const LEAD_IN = 14; // pause avant la première phrase d'une scène
export const GAP = 9; // respiration entre deux phrases
export const TAIL = 24; // pause en fin de scène (> durée de transition)
export const TRANSITION = 15; // chevauchement entre deux scènes
const MIN_SEGMENT_SECONDS = 1.4;

export type SegmentTiming = { from: number; duration: number; text: string; audioSrc?: string };
export type SceneTiming = {
  id: string;
  durationInFrames: number;
  segments: SegmentTiming[];
  /** Durée de la transition qui suit cette scène (0 pour la dernière ou « none »). */
  transitionAfter: number;
  /** Image de début de la scène dans la vidéo complète. */
  startFrame: number;
};

export function countWords(text: string): number {
  return text
    .replace(/[’']/g, " ")
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function segmentFrames(seg: NarrationSegment, wordsPerMinute: number, fps = FPS): number {
  if (seg.audio) return Math.ceil((seg.audio.durationMs / 1000) * fps);
  const seconds = Math.max(MIN_SEGMENT_SECONDS, (countWords(seg.text) / wordsPerMinute) * 60);
  return Math.ceil(seconds * fps);
}

export function sceneTiming(scene: Scene, wordsPerMinute: number, fps = FPS): Omit<SceneTiming, "transitionAfter" | "startFrame"> {
  let cursor = LEAD_IN;
  const segments = scene.narration.map((seg, i) => {
    const duration = segmentFrames(seg, wordsPerMinute, fps);
    const t: SegmentTiming = { from: cursor, duration, text: seg.text, audioSrc: seg.audio?.src };
    cursor += duration + (i < scene.narration.length - 1 ? GAP : 0);
    return t;
  });
  return { id: scene.id, durationInFrames: cursor + TAIL, segments };
}

export function computeTimeline(scenario: Scenario, fps = FPS) {
  const wpm = scenario.meta.wordsPerMinute;
  let start = 0;
  const scenes: SceneTiming[] = scenario.scenes.map((scene, i) => {
    const base = sceneTiming(scene, wpm, fps);
    const next = scenario.scenes[i + 1];
    const transitionAfter = next && next.transition !== "none" ? TRANSITION : 0;
    const t: SceneTiming = { ...base, transitionAfter, startFrame: start };
    start += base.durationInFrames - transitionAfter;
    return t;
  });
  const last = scenes[scenes.length - 1];
  const totalFrames = last.startFrame + last.durationInFrames;
  return { fps, scenes, totalFrames, totalSeconds: totalFrames / fps };
}

/** Image (locale à la scène) à laquelle commence le segment `cue`. */
export function cueFrame(timing: Pick<SceneTiming, "segments">, cue: number | undefined, fallbackIndex = 0): number {
  const idx = cue ?? fallbackIndex;
  const seg = timing.segments[Math.min(idx, timing.segments.length - 1)];
  return seg ? seg.from : 0;
}

/** Plages de durée cibles par format (en secondes). */
export const FORMAT_RANGES: Record<Scenario["meta"]["format"], [number, number]> = {
  // plages contiguës : Flash 2–3,5 min, Standard ≈ 5 min, Approfondi ≈ 10 min
  flash: [120, 210],
  standard: [210, 390],
  approfondi: [390, 720],
};
