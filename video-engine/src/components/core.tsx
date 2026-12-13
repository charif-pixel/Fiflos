import React, { createContext, useContext } from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Scene } from "../scenario/schema";
import type { SceneTiming } from "../scenario/timing";
import { cueFrame } from "../scenario/timing";
import { FONT_FAMILY, type Theme } from "../theme/themes";

export type SceneContextValue = { scene: Scene; timing: SceneTiming; theme: Theme; index: number; total: number };
export const SceneContext = createContext<SceneContextValue | null>(null);
export const ThemeContext = createContext<Theme | null>(null);

export function useScene() {
  const v = useContext(SceneContext);
  if (!v) throw new Error("useScene hors d'une scène");
  return v;
}

export function useTheme(): Theme {
  const v = useContext(ThemeContext);
  if (!v) throw new Error("useTheme hors du thème");
  return v;
}

/** Dimensions utiles : `u` = 1 px de référence sur une base 1080. */
export function useLayout() {
  const { width, height } = useVideoConfig();
  const portrait = height > width;
  const u = Math.min(width, height) / 1080;
  return { width, height, portrait, u };
}

/** Image locale à laquelle commence le repère de narration donné. */
export function useCueFrame(cue: number | undefined, fallback = 0) {
  const { timing } = useScene();
  return cueFrame(timing, cue, fallback);
}

/** Progression 0 → 1 d'une apparition élastique démarrant à `delay`. */
export function useAppear(delay: number, damping = 16) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, mass: 0.7, stiffness: 120 } });
}

/** Progression linéaire lissée entre deux images. */
export function useProgress(from: number, duration: number, easing = Easing.bezier(0.33, 1, 0.68, 1)) {
  const frame = useCurrentFrame();
  return interpolate(frame, [from, from + Math.max(1, duration)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
}

/** Index du segment de narration en cours. */
export function useActiveSegment() {
  const frame = useCurrentFrame();
  const { timing } = useScene();
  let idx = -1;
  timing.segments.forEach((s, i) => {
    if (frame >= s.from) idx = i;
  });
  return idx;
}

type RevealProps = {
  delay: number;
  children: React.ReactNode;
  from?: "bottom" | "left" | "right" | "top" | "scale";
  distance?: number;
  style?: React.CSSProperties;
};

/** Fait apparaître son contenu (fondu + glissement) à l'image `delay`. */
export const Reveal: React.FC<RevealProps> = ({ delay, children, from = "bottom", distance = 40, style }) => {
  const p = useAppear(delay);
  const { u } = useLayout();
  const d = (1 - p) * distance * u;
  const transform =
    from === "scale"
      ? `scale(${0.85 + 0.15 * p})`
      : from === "left"
        ? `translateX(${-d}px)`
        : from === "right"
          ? `translateX(${d}px)`
          : from === "top"
            ? `translateY(${-d}px)`
            : `translateY(${d}px)`;
  return <div style={{ opacity: Math.min(1, p * 1.4), transform, ...style }}>{children}</div>;
};

/**
 * Texte qui apparaît mot à mot pendant une durée donnée, avec surlignage
 * animé des mots-clés.
 */
export const WordReveal: React.FC<{
  text: string;
  start: number;
  duration: number;
  highlights?: string[];
  style?: React.CSSProperties;
}> = ({ text, start, duration, highlights = [], style }) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const words = text.split(/(\s+)/);
  const real = words.filter((w) => w.trim()).length;
  const perWord = Math.max(1.2, duration / Math.max(1, real));
  const hl = highlights.map((h) => h.toLowerCase());
  let wi = 0;
  return (
    <span style={style}>
      {words.map((w, i) => {
        if (!w.trim()) return w;
        const at = start + wi * perWord;
        wi++;
        const p = interpolate(frame, [at, at + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const clean = w.toLowerCase().replace(/[^\p{L}\p{N}'-]/gu, "");
        const isHl = hl.some((h) => h.split(/\s+/).some((part) => part === clean));
        const hp = interpolate(frame, [at + 6, at + 20], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <span
            key={i}
            style={{
              opacity: 0.12 + 0.88 * p,
              display: "inline-block",
              transform: `translateY(${(1 - p) * 10}px)`,
              ...(isHl
                ? {
                    backgroundImage: `linear-gradient(${theme.highlight}, ${theme.highlight})`,
                    backgroundRepeat: "no-repeat",
                    backgroundSize: `${hp}% 42%`,
                    backgroundPosition: "0 88%",
                    fontWeight: 700,
                  }
                : null),
            }}
          >
            {w}
          </span>
        );
      })}
    </span>
  );
};

/** Titre de scène avec trait animé. */
export const SceneHeading: React.FC<{ children: React.ReactNode; delay?: number; align?: "left" | "center" }> = ({
  children,
  delay = 0,
  align = "left",
}) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const p = useAppear(delay);
  const line = useProgress(delay + 6, 18);
  return (
    <div style={{ textAlign: align, marginBottom: 36 * u }}>
      <div
        style={{
          fontSize: (portrait ? 64 : 62) * u,
          fontWeight: 700,
          color: theme.ink,
          lineHeight: 1.12,
          letterSpacing: -1 * u,
          opacity: p,
          transform: `translateY(${(1 - p) * 30 * u}px)`,
        }}
      >
        {children}
      </div>
      <div
        style={{
          height: 8 * u,
          width: 120 * u * line,
          borderRadius: 8 * u,
          background: `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})`,
          marginTop: 18 * u,
          marginLeft: align === "center" ? "auto" : 0,
          marginRight: align === "center" ? "auto" : 0,
        }}
      />
    </div>
  );
};

export const Pill: React.FC<{ color: string; children: React.ReactNode; solid?: boolean; style?: React.CSSProperties }> = ({
  color,
  children,
  solid,
  style,
}) => {
  const { u } = useLayout();
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10 * u,
        padding: `${8 * u}px ${20 * u}px`,
        borderRadius: 999,
        fontSize: 24 * u,
        fontWeight: 600,
        color: solid ? "#fff" : color,
        background: solid ? color : `${color}1F`,
        border: `${2 * u}px solid ${color}55`,
        ...style,
      }}
    >
      {children}
    </span>
  );
};

export const baseText = (theme: Theme): React.CSSProperties => ({ fontFamily: FONT_FAMILY, color: theme.ink });

/** Rend une notation de formule simple : CO_2, x^2, ->. */
export function renderFormula(src: string, key = 0): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const text = src.replace(/->/g, "→").replace(/<=>/g, "⇌");
  const re = /([_^])(\{[^}]*\}|\d+|[a-zA-Z])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = key;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<span key={k++}>{text.slice(last, m.index)}</span>);
    const body = m[2].startsWith("{") ? m[2].slice(1, -1) : m[2];
    out.push(
      m[1] === "_" ? (
        <sub key={k++} style={{ fontSize: "0.6em", verticalAlign: "-0.25em" }}>
          {body}
        </sub>
      ) : (
        <sup key={k++} style={{ fontSize: "0.6em", verticalAlign: "0.55em" }}>
          {body}
        </sup>
      ),
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(<span key={k++}>{text.slice(last)}</span>);
  return out;
}
