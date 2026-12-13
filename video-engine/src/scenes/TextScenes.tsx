import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import type { SceneOf } from "../scenario/schema";
import { Illustration } from "../illustrations";
import { Pill, renderFormula, Reveal, SceneHeading, useAppear, useCueFrame, useLayout, useProgress, useScene, useTheme, WordReveal } from "../components/core";

function useSegDuration(cue: number | undefined, fallback = 0) {
  const { timing } = useScene();
  const s = timing.segments[Math.min(cue ?? fallback, timing.segments.length - 1)];
  return s ? s.duration : 30;
}

/* ───────────────────────── AnimatedTitle ───────────────────────── */

export const AnimatedTitle: React.FC<{ scene: SceneOf<"title"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const frame = useCurrentFrame();
  const words = scene.title.split(" ");
  const ring = useProgress(0, 40);
  return (
    <div style={{ textAlign: "center", position: "relative" }}>
      <svg
        width={760 * u}
        height={760 * u}
        viewBox="0 0 200 200"
        style={{ position: "absolute", left: "50%", top: "50%", transform: `translate(-50%,-50%) rotate(${frame * 0.15}deg)`, opacity: 0.9 }}
      >
        <circle cx="100" cy="100" r="92" fill="none" stroke={theme.accent} strokeOpacity={0.25} strokeWidth="0.8" strokeDasharray={`${578 * ring} 578`} />
        <circle cx="100" cy="100" r="80" fill="none" stroke={theme.accent2} strokeOpacity={0.3} strokeWidth="0.6" strokeDasharray="2 4" />
      </svg>
      {scene.kicker && (
        <Reveal delay={4} from="top">
          <Pill color={theme.accent}>{scene.kicker}</Pill>
        </Reveal>
      )}
      <div
        style={{
          fontSize: (portrait ? 96 : 104) * u,
          fontWeight: 800,
          lineHeight: 1.05,
          letterSpacing: -2 * u,
          marginTop: 36 * u,
          position: "relative",
        }}
      >
        {words.map((w, i) => {
          const p = useAppearSafe(8 + i * 5);
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                marginRight: "0.25em",
                opacity: p,
                transform: `translateY(${(1 - p) * 60 * u}px) rotate(${(1 - p) * 4}deg)`,
                color: i === words.length - 1 ? theme.accent : theme.ink,
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
      {scene.subtitle && (
        <Reveal delay={20 + words.length * 5}>
          <div style={{ fontSize: (portrait ? 40 : 40) * u, color: theme.muted, marginTop: 30 * u, fontWeight: 400 }}>
            {scene.subtitle}
          </div>
        </Reveal>
      )}
    </div>
  );
};

// Les hooks doivent être appelés dans le même ordre : wrapper explicite.
function useAppearSafe(delay: number) {
  return useAppear(delay, 14);
}

/* ───────────────────────── AnimatedText ───────────────────────── */

export const AnimatedText: React.FC<{ scene: SceneOf<"text"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const draw = useProgress(6, 50);
  const text = (
    <div style={{ display: "flex", flexDirection: "column", gap: 30 * u, flex: 1 }}>
      {scene.paragraphs.map((p, i) => (
        <Paragraph key={i} index={i} cue={p.cue} text={p.text} highlights={scene.highlights} portrait={portrait} accent={theme.accent} />
      ))}
    </div>
  );
  if (!scene.illustration) {
    return (
      <div>
        <SceneHeading>{scene.heading}</SceneHeading>
        {text}
      </div>
    );
  }
  const size = (portrait ? 560 : 560) * u;
  return (
    <div>
      <SceneHeading>{scene.heading}</SceneHeading>
      <div style={{ display: "flex", flexDirection: portrait ? "column-reverse" : "row", gap: 60 * u, alignItems: "center" }}>
        {text}
        <div style={{ flexShrink: 0, filter: scene.illustrationDim ? "grayscale(0.85) brightness(0.55)" : undefined }}>
          <Illustration name={scene.illustration} progress={draw} theme={theme} size={size} />
        </div>
      </div>
    </div>
  );
};

const Paragraph: React.FC<{ index: number; cue?: number; text: string; highlights: string[]; portrait: boolean; accent: string }> = ({
  index,
  cue,
  text,
  highlights,
  portrait,
  accent,
}) => {
  const start = useCueFrame(cue, index);
  const dur = useSegDuration(cue, index);
  const { u } = useLayout();
  const bar = useProgress(start, 12);
  return (
    <div style={{ display: "flex", gap: 26 * u, alignItems: "stretch" }}>
      <div style={{ width: 8 * u, borderRadius: 8 * u, background: accent, transform: `scaleY(${bar})`, transformOrigin: "top" }} />
      <div style={{ fontSize: (portrait ? 44 : 44) * u, lineHeight: 1.45, fontWeight: 400, flex: 1 }}>
        <WordReveal text={text} start={start} duration={dur * 0.75} highlights={highlights} />
      </div>
    </div>
  );
};

/* ───────────────────────── DefinitionCard ───────────────────────── */

export const DefinitionCard: React.FC<{ scene: SceneOf<"definition"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const card = useAppear(4);
  const start = useCueFrame(0);
  const dur = useSegDuration(0);
  const noteAt = useCueFrame(scene.noteCue, scene.narration.length - 1);
  return (
    <div
      style={{
        background: theme.surface,
        borderRadius: 36 * u,
        padding: portrait ? `${64 * u}px ${54 * u}px` : `${70 * u}px ${90 * u}px`,
        boxShadow: `0 ${30 * u}px ${80 * u}px rgba(0,0,0,${theme.dark ? 0.4 : 0.1})`,
        border: `${2 * u}px solid ${theme.line}`,
        transform: `translateY(${(1 - card) * 80 * u}px) scale(${0.94 + 0.06 * card})`,
        opacity: card,
        position: "relative",
        overflow: "hidden",
        marginTop: portrait ? 40 * u : 0,
      }}
    >
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 16 * u, background: `linear-gradient(${theme.accent}, ${theme.accent2})` }} />
      <div style={{ position: "absolute", right: 50 * u, top: -40 * u, fontSize: 320 * u, color: theme.accent, opacity: 0.08, fontWeight: 800, lineHeight: 1 }}>
        “
      </div>
      <Reveal delay={10} from="left">
        <Pill color={theme.accent} solid>
          Définition du cours
        </Pill>
      </Reveal>
      <Reveal delay={14} from="left">
        <div style={{ fontSize: (portrait ? 76 : 80) * u, fontWeight: 800, color: theme.accent, marginTop: 28 * u, letterSpacing: -1 * u }}>
          {scene.term}
        </div>
      </Reveal>
      <div style={{ fontSize: (portrait ? 44 : 46) * u, lineHeight: 1.45, marginTop: 24 * u }}>
        <WordReveal text={scene.definition} start={start} duration={dur * 0.85} />
      </div>
      {scene.note && (
        <Reveal delay={noteAt}>
          <div
            style={{
              marginTop: 36 * u,
              padding: `${22 * u}px ${28 * u}px`,
              background: `${theme.accent2}1A`,
              borderRadius: 20 * u,
              fontSize: 34 * u,
              lineHeight: 1.4,
              color: theme.ink,
            }}
          >
            <b style={{ color: theme.accent2 }}>À retenir · </b>
            {scene.note}
          </div>
        </Reveal>
      )}
    </div>
  );
};

/* ───────────────────────── QuizScene ───────────────────────── */

export const QuizScene: React.FC<{ scene: SceneOf<"quiz"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const frame = useCurrentFrame();
  const reveal = useCueFrame(scene.revealCue);
  const revealed = frame >= reveal;
  const thinkStart = 30;
  const thinking = interpolate(frame, [thinkStart, reveal], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const letters = ["A", "B", "C", "D"];
  return (
    <div>
      <Reveal delay={0} from="top">
        <div style={{ display: "flex", alignItems: "center", gap: 20 * u, marginBottom: 26 * u }}>
          <Pill color={theme.accent3} solid>
            Petit quiz
          </Pill>
          {!revealed && (
            <svg width={56 * u} height={56 * u} viewBox="0 0 40 40">
              <circle cx="20" cy="20" r="16" fill="none" stroke={theme.line} strokeWidth="4" />
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke={theme.accent3}
                strokeWidth="4"
                strokeDasharray={`${100.5 * thinking} 100.5`}
                transform="rotate(-90 20 20)"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>
      </Reveal>
      <Reveal delay={6}>
        <div style={{ fontSize: (portrait ? 54 : 56) * u, fontWeight: 700, lineHeight: 1.2, marginBottom: 40 * u }}>{scene.question}</div>
      </Reveal>
      <div style={{ display: "grid", gridTemplateColumns: portrait ? "1fr" : "1fr 1fr", gap: 22 * u }}>
        {scene.options.map((o, i) => {
          const correct = i === scene.answerIndex;
          const bg = revealed ? (correct ? theme.success : theme.surface) : theme.surface;
          return (
            <Reveal key={i} delay={14 + i * 6} from="scale">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 22 * u,
                  padding: `${24 * u}px ${28 * u}px`,
                  borderRadius: 24 * u,
                  background: bg,
                  color: revealed && correct ? "#fff" : theme.ink,
                  border: `${3 * u}px solid ${revealed && correct ? theme.success : theme.line}`,
                  opacity: revealed && !correct ? 0.45 : 1,
                  fontSize: 38 * u,
                  fontWeight: 500,
                  transform: revealed && correct ? `scale(${1 + 0.03 * Math.sin(Math.min(1, (frame - reveal) / 10) * Math.PI)})` : undefined,
                }}
              >
                <span
                  style={{
                    width: 58 * u,
                    height: 58 * u,
                    flexShrink: 0,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 700,
                    background: revealed && correct ? "rgba(255,255,255,0.25)" : `${theme.accent3}22`,
                    color: revealed && correct ? "#fff" : theme.accent3,
                  }}
                >
                  {revealed && correct ? "✓" : letters[i]}
                </span>
                {o}
              </div>
            </Reveal>
          );
        })}
      </div>
      {revealed && (
        <Reveal delay={reveal + 8}>
          <div style={{ marginTop: 34 * u, fontSize: 34 * u, lineHeight: 1.4, color: theme.muted }}>
            <b style={{ color: theme.success }}>Explication · </b>
            {renderFormula(scene.explanation)}
          </div>
        </Reveal>
      )}
    </div>
  );
};

/* ───────────────────────── SummaryScene ───────────────────────── */

export const SummaryScene: React.FC<{ scene: SceneOf<"summary"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  return (
    <div>
      <SceneHeading>{scene.heading}</SceneHeading>
      <div style={{ display: "flex", flexDirection: "column", gap: (portrait ? 24 : 16) * u }}>
        {scene.points.map((p, i) => (
          <SummaryPoint key={i} index={i} cue={p.cue} text={p.text} compact={scene.points.length > 4} color={[theme.accent, theme.accent2, theme.accent3][i % 3]} />
        ))}
      </div>
    </div>
  );
};

const SummaryPoint: React.FC<{ index: number; cue?: number; text: string; color: string; compact: boolean }> = ({ index, cue, text, color, compact }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const at = useCueFrame(cue, index);
  const check = useProgress(at + 4, 14);
  return (
    <Reveal delay={at} from="left">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 26 * u,
          background: theme.surface,
          border: `${2 * u}px solid ${theme.line}`,
          borderRadius: 24 * u,
          padding: `${(compact ? 14 : 20) * u}px ${28 * u}px`,
        }}
      >
        <svg width={(compact ? 48 : 56) * u} height={(compact ? 48 : 56) * u} viewBox="0 0 40 40" style={{ flexShrink: 0 }}>
          <circle cx="20" cy="20" r="18" fill={color} />
          <path d="M11 21 l6 6 l12 -14" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="30" strokeDashoffset={30 * (1 - check)} />
        </svg>
        <div style={{ fontSize: (compact ? 33 : 38) * u, lineHeight: 1.3, fontWeight: 500 }}>{renderFormula(text)}</div>
      </div>
    </Reveal>
  );
};
