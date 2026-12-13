import React, { useMemo } from "react";
import { AbsoluteFill, Html5Audio, Sequence, useCurrentFrame } from "remotion";
import { linearTiming, TransitionSeries, type TransitionPresentation } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { type Scenario, type Scene } from "./scenario/schema";
import { computeTimeline, type SceneTiming } from "./scenario/timing";
import { SceneContext, ThemeContext, useLayout } from "./components/core";
import { SceneShell } from "./components/SceneShell";
import { THEME_TOKENS, type Theme } from "./theme/themes";
import { AnimatedText, AnimatedTitle, DefinitionCard, QuizScene, SummaryScene } from "./scenes/TextScenes";
import { DiagramScene, ProcessScene, TimelineScene } from "./scenes/DiagramScenes";
import { ComparisonScene, FormulaScene, IllustrationScene, StatisticsScene } from "./scenes/DataScenes";
import { waitForFonts } from "./theme/fonts";

waitForFonts();

/** Choisit le composant visuel adapté au type de contenu de la scène. */
const SceneBody: React.FC<{ scene: Scene }> = ({ scene }) => {
  switch (scene.type) {
    case "title":
      return <AnimatedTitle scene={scene} />;
    case "text":
      return <AnimatedText scene={scene} />;
    case "definition":
      return <DefinitionCard scene={scene} />;
    case "diagram":
      return <DiagramScene scene={scene} />;
    case "timeline":
      return <TimelineScene scene={scene} />;
    case "statistics":
      return <StatisticsScene scene={scene} />;
    case "comparison":
      return <ComparisonScene scene={scene} />;
    case "formula":
      return <FormulaScene scene={scene} />;
    case "process":
      return <ProcessScene scene={scene} />;
    case "illustration":
      return <IllustrationScene scene={scene} />;
    case "quiz":
      return <QuizScene scene={scene} />;
    case "summary":
      return <SummaryScene scene={scene} />;
  }
};

const SceneFrame: React.FC<{ scene: Scene; timing: SceneTiming; theme: Theme; index: number; total: number; subtitles: boolean }> = (props) => {
  const { scene, timing } = props;
  return (
    <SceneContext.Provider value={props}>
      <SceneShell subtitles={props.subtitles}>
        <SceneBody scene={scene} />
      </SceneShell>
      {timing.segments.map((s, i) =>
        s.audioSrc ? (
          <Sequence key={i} from={s.from} durationInFrames={s.duration + 2} layout="none">
            <Html5Audio src={s.audioSrc} />
          </Sequence>
        ) : null,
      )}
    </SceneContext.Provider>
  );
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function presentationFor(kind: Scene["transition"], portrait: boolean): TransitionPresentation<any> {
  switch (kind) {
    case "slide":
      return slide({ direction: portrait ? "from-bottom" : "from-right" });
    case "wipe":
      return wipe({ direction: portrait ? "from-bottom" : "from-left" });
    default:
      return fade();
  }
}

const ProgressBar: React.FC<{ total: number; theme: Theme; marks: number[] }> = ({ total, theme, marks }) => {
  const frame = useCurrentFrame();
  const { u, portrait } = useLayout();
  const h = (portrait ? 8 : 6) * u;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: h, background: `${theme.ink}14` }}>
      <div style={{ height: "100%", width: `${(frame / total) * 100}%`, background: `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})` }} />
      {marks.map((m, i) => (
        <div key={i} style={{ position: "absolute", left: `${(m / total) * 100}%`, top: 0, bottom: 0, width: 2 * u, background: theme.bg }} />
      ))}
    </div>
  );
};

export const CourseVideo: React.FC<{ scenario: Scenario }> = ({ scenario }) => {
  const theme = THEME_TOKENS[scenario.meta.theme];
  const timeline = useMemo(() => computeTimeline(scenario), [scenario]);
  const portrait = scenario.meta.orientation === "portrait";
  return (
    <ThemeContext.Provider value={theme}>
      <AbsoluteFill style={{ background: theme.bg }}>
        <TransitionSeries>
          {scenario.scenes.flatMap((scene, i) => {
            const t = timeline.scenes[i];
            const items = [
              <TransitionSeries.Sequence key={scene.id} durationInFrames={t.durationInFrames}>
                <SceneFrame scene={scene} timing={t} theme={theme} index={i} total={scenario.scenes.length} subtitles={scenario.meta.subtitles} />
              </TransitionSeries.Sequence>,
            ];
            const next = scenario.scenes[i + 1];
            if (next && t.transitionAfter > 0) {
              items.push(
                <TransitionSeries.Transition
                  key={`${scene.id}-t`}
                  presentation={presentationFor(next.transition, portrait)}
                  timing={linearTiming({ durationInFrames: t.transitionAfter })}
                />,
              );
            }
            return items;
          })}
        </TransitionSeries>
        <ProgressBar total={timeline.totalFrames} theme={theme} marks={timeline.scenes.slice(1).map((s) => s.startFrame)} />
      </AbsoluteFill>
    </ThemeContext.Provider>
  );
};
