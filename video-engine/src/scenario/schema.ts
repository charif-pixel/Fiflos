import { z } from "zod";

/**
 * Format du scénario pédagogique reçu par le moteur vidéo.
 *
 * Règle de fidélité : chaque scène porte sa traçabilité (chapitre, pages,
 * passages originaux) et déclare explicitement ses reformulations, analogies
 * et exemples fictifs. Le moteur affiche ces signalements dans la vidéo.
 */

const nonEmpty = z.string().trim().min(1);

/** Un segment de narration = une phrase (ou un groupe court) dite par la voix off. */
export const NarrationSegmentSchema = z.object({
  text: nonEmpty,
  /** Rempli en phase 3 (voix off) : fichier audio et durée réelle mesurée. */
  audio: z
    .object({
      src: nonEmpty,
      durationMs: z.number().positive(),
    })
    .optional(),
});

/** Indice du segment de narration à partir duquel un élément visuel apparaît. */
const cue = z.number().int().min(0);

export const SourceRefSchema = z.object({
  chapter: nonEmpty,
  pages: z.array(z.number().int().positive()).min(1),
  /** Passages copiés tels quels depuis le document importé. */
  excerpts: z.array(nonEmpty).min(1),
});

export const ReformulationSchema = z.object({
  original: nonEmpty,
  reformulated: nonEmpty,
});

const sceneBase = {
  id: nonEmpty,
  narration: z.array(NarrationSegmentSchema).min(1),
  source: SourceRefSchema,
  concepts: z.array(nonEmpty).default([]),
  reformulations: z.array(ReformulationSchema).default([]),
  /** Exemples inventés pour illustrer une notion du cours : toujours signalés à l'écran. */
  fictionalExamples: z.array(nonEmpty).default([]),
  /** Analogies : aides à la compréhension, jamais présentées comme des faits du cours. */
  analogies: z.array(nonEmpty).default([]),
  transition: z.enum(["fade", "slide", "wipe", "none"]).default("fade"),
};

const item = z.object({ text: nonEmpty, cue: cue.optional() });

export const TitleSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("title"),
  kicker: z.string().optional(),
  title: nonEmpty,
  subtitle: z.string().optional(),
});

export const TextSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("text"),
  heading: nonEmpty,
  paragraphs: z.array(item).min(1),
  /** Mots surlignés dans les paragraphes. */
  highlights: z.array(nonEmpty).default([]),
  /** Illustration décorative facultative à côté du texte. */
  illustration: z.enum(["leaf", "plant", "sun", "cell", "chloroplast", "book", "flask", "globe"]).optional(),
  /** Illustration assombrie (ex. « dans le noir »). */
  illustrationDim: z.boolean().default(false),
});

export const DefinitionSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("definition"),
  term: nonEmpty,
  /** Définition recopiée mot pour mot depuis le cours. */
  definition: nonEmpty,
  note: z.string().optional(),
  noteCue: cue.optional(),
});

export const DiagramSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("diagram"),
  heading: nonEmpty,
  center: nonEmpty,
  /** "in" : les éléments convergent vers le centre ; "out" : ils en partent. */
  direction: z.enum(["in", "out", "both"]).default("in"),
  nodes: z
    .array(
      z.object({
        label: nonEmpty,
        detail: z.string().optional(),
        side: z.enum(["in", "out"]).optional(),
        cue: cue.optional(),
      }),
    )
    .min(2)
    .max(8),
});

export const TimelineSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("timeline"),
  heading: nonEmpty,
  events: z
    .array(z.object({ date: nonEmpty, label: nonEmpty, detail: z.string().optional(), cue: cue.optional() }))
    .min(2)
    .max(7),
});

export const StatisticsSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("statistics"),
  heading: nonEmpty,
  display: z.enum(["bars", "counters"]).default("bars"),
  stats: z
    .array(
      z.object({
        value: z.number(),
        /** Texte exact du cours (ex. « 0,04 % ») : c'est lui qui est affiché. */
        display: nonEmpty,
        label: nonEmpty,
        cue: cue.optional(),
      }),
    )
    .min(1)
    .max(6),
});

export const ComparisonSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("comparison"),
  heading: nonEmpty,
  left: nonEmpty,
  right: nonEmpty,
  rows: z
    .array(z.object({ criterion: nonEmpty, left: nonEmpty, right: nonEmpty, cue: cue.optional() }))
    .min(1)
    .max(6),
});

export const FormulaSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("formula"),
  heading: nonEmpty,
  /** Notation simple : « CO_2 » → indice, « x^2 » → exposant, « -> » → flèche. */
  formula: nonEmpty,
  legend: z.array(z.object({ symbol: nonEmpty, meaning: nonEmpty, cue: cue.optional() })).default([]),
});

export const ProcessSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("process"),
  heading: nonEmpty,
  steps: z
    .array(z.object({ label: nonEmpty, detail: z.string().optional(), cue: cue.optional() }))
    .min(2)
    .max(6),
});

export const ILLUSTRATIONS = ["leaf", "plant", "sun", "cell", "chloroplast", "book", "flask", "globe"] as const;

export const IllustrationSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("illustration"),
  heading: nonEmpty,
  illustration: z.enum(ILLUSTRATIONS),
  caption: z.string().optional(),
  /** Étiquettes posées sur l'illustration (coordonnées en % de l'illustration). */
  labels: z
    .array(
      z.object({
        text: nonEmpty,
        x: z.number().min(0).max(100),
        y: z.number().min(0).max(100),
        cue: cue.optional(),
      }),
    )
    .max(6)
    .default([]),
});

export const QuizSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("quiz"),
  question: nonEmpty,
  options: z.array(nonEmpty).min(2).max(4),
  answerIndex: z.number().int().min(0),
  explanation: nonEmpty,
  /** Segment de narration où la bonne réponse est révélée. */
  revealCue: cue,
});

export const SummarySceneSchema = z.object({
  ...sceneBase,
  type: z.literal("summary"),
  heading: nonEmpty,
  points: z.array(item).min(2).max(7),
});

export const SceneSchema = z.discriminatedUnion("type", [
  TitleSceneSchema,
  TextSceneSchema,
  DefinitionSceneSchema,
  DiagramSceneSchema,
  TimelineSceneSchema,
  StatisticsSceneSchema,
  ComparisonSceneSchema,
  FormulaSceneSchema,
  ProcessSceneSchema,
  IllustrationSceneSchema,
  QuizSceneSchema,
  SummarySceneSchema,
]);

export const THEMES = ["lagune", "savane", "ardoise"] as const;

export const ScenarioSchema = z
  .object({
    version: z.literal(1),
    meta: z.object({
      title: nonEmpty,
      subject: nonEmpty,
      level: nonEmpty,
      language: z.literal("fr").default("fr"),
      format: z.enum(["flash", "standard", "approfondi"]),
      orientation: z.enum(["landscape", "portrait"]).default("landscape"),
      theme: z.enum(THEMES).default("lagune"),
      subtitles: z.boolean().default(true),
      /** Vitesse de lecture estimée tant qu'il n'y a pas d'audio réel (mots / minute). */
      wordsPerMinute: z.number().min(90).max(220).default(150),
    }),
    document: z.object({
      fileName: nonEmpty,
      title: nonEmpty,
      /** Empreinte SHA-256 du texte source, pour relier le scénario à un document précis. */
      sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    }),
    scenes: z.array(SceneSchema).min(1),
  })
  .superRefine((s, ctx) => {
    const ids = new Set<string>();
    s.scenes.forEach((scene, i) => {
      if (ids.has(scene.id)) {
        ctx.addIssue({ code: "custom", path: ["scenes", i, "id"], message: `Identifiant de scène en double : ${scene.id}` });
      }
      ids.add(scene.id);
      const max = scene.narration.length - 1;
      const cues = collectCues(scene);
      for (const c of cues) {
        if (c > max) {
          ctx.addIssue({
            code: "custom",
            path: ["scenes", i],
            message: `Scène « ${scene.id} » : le repère ${c} dépasse le nombre de phrases de narration (${max + 1}).`,
          });
        }
      }
      if (scene.type === "quiz" && scene.answerIndex >= scene.options.length) {
        ctx.addIssue({ code: "custom", path: ["scenes", i, "answerIndex"], message: "Réponse du quiz hors des options." });
      }
    });
  });

export type Scenario = z.infer<typeof ScenarioSchema>;
export type ScenarioInput = z.input<typeof ScenarioSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type SceneOf<T extends Scene["type"]> = Extract<Scene, { type: T }>;
export type NarrationSegment = z.infer<typeof NarrationSegmentSchema>;

export function collectCues(scene: Scene): number[] {
  switch (scene.type) {
    case "text":
    case "summary":
      return (scene.type === "text" ? scene.paragraphs : scene.points).flatMap((p) => (p.cue === undefined ? [] : [p.cue]));
    case "definition":
      return scene.noteCue === undefined ? [] : [scene.noteCue];
    case "diagram":
      return scene.nodes.flatMap((n) => (n.cue === undefined ? [] : [n.cue]));
    case "timeline":
      return scene.events.flatMap((n) => (n.cue === undefined ? [] : [n.cue]));
    case "statistics":
      return scene.stats.flatMap((n) => (n.cue === undefined ? [] : [n.cue]));
    case "comparison":
      return scene.rows.flatMap((n) => (n.cue === undefined ? [] : [n.cue]));
    case "formula":
      return scene.legend.flatMap((n) => (n.cue === undefined ? [] : [n.cue]));
    case "process":
      return scene.steps.flatMap((n) => (n.cue === undefined ? [] : [n.cue]));
    case "illustration":
      return scene.labels.flatMap((n) => (n.cue === undefined ? [] : [n.cue]));
    case "quiz":
      return [scene.revealCue];
    case "title":
      return [];
  }
}

/** Valide un scénario et renvoie des messages d'erreur lisibles en français. */
export function parseScenario(input: unknown): { ok: true; scenario: Scenario } | { ok: false; errors: string[] } {
  const r = ScenarioSchema.safeParse(input);
  if (r.success) return { ok: true, scenario: r.data };
  return { ok: false, errors: r.error.issues.map((i) => `${i.path.join(".") || "(racine)"} : ${i.message}`) };
}
