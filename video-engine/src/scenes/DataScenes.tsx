import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import type { SceneOf } from "../scenario/schema";
import { renderFormula, Reveal, SceneHeading, useActiveSegment, useAppear, useCueFrame, useLayout, useProgress, useTheme } from "../components/core";
import { Illustration } from "../illustrations";

/* ───────────────────────── StatisticsScene ───────────────────────── */

/**
 * Le texte affiché à la fin de l'animation est toujours `display`, recopié du
 * cours. Le compteur ne fait que « monter » jusqu'à cette valeur exacte.
 */
export function countingText(display: string, progress: number): string {
  if (progress >= 1) return display;
  const m = display.match(/\d+(?:[.,]\d+)?/);
  if (!m) return display;
  const raw = m[0];
  const sep = raw.includes(",") ? "," : ".";
  const decimals = raw.includes(sep) ? raw.split(sep)[1].length : 0;
  const target = Number(raw.replace(",", "."));
  const v = (target * progress).toFixed(decimals).replace(".", sep);
  return display.replace(raw, v);
}

export const StatisticsScene: React.FC<{ scene: SceneOf<"statistics"> }> = ({ scene }) => {
  const { u, portrait } = useLayout();
  const max = Math.max(...scene.stats.map((s) => Math.abs(s.value)));
  return (
    <div>
      <SceneHeading>{scene.heading}</SceneHeading>
      {scene.display === "bars" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 34 * u }}>
          {scene.stats.map((s, i) => (
            <StatBar key={i} index={i} stat={s} max={max} />
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: portrait ? "1fr" : `repeat(${Math.min(3, scene.stats.length)}, 1fr)`, gap: 30 * u }}>
          {scene.stats.map((s, i) => (
            <StatCounter key={i} index={i} stat={s} />
          ))}
        </div>
      )}
    </div>
  );
};

type Stat = SceneOf<"statistics">["stats"][number];

const StatBar: React.FC<{ index: number; stat: Stat; max: number }> = ({ index, stat, max }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const at = useCueFrame(stat.cue, index);
  const grow = useProgress(at + 4, 34);
  const color = [theme.accent, theme.accent2, theme.accent3, theme.success][index % 4];
  const ratio = Math.max(0.012, Math.abs(stat.value) / max);
  return (
    <Reveal delay={at} from="left">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 * u }}>
        <span style={{ fontSize: (portrait ? 36 : 36) * u, fontWeight: 600 }}>{renderFormula(stat.label)}</span>
        <span style={{ fontSize: (portrait ? 54 : 56) * u, fontWeight: 800, color }}>{countingText(stat.display, grow)}</span>
      </div>
      <div style={{ height: 44 * u, borderRadius: 44 * u, background: `${color}1F`, overflow: "hidden" }}>
        <div
          style={{
            height: "100%",
            width: `${ratio * 100 * grow}%`,
            minWidth: grow > 0 ? 14 * u : 0,
            borderRadius: 44 * u,
            background: `linear-gradient(90deg, ${color}CC, ${color})`,
          }}
        />
      </div>
    </Reveal>
  );
};

const StatCounter: React.FC<{ index: number; stat: Stat }> = ({ index, stat }) => {
  const theme = useTheme();
  const { u } = useLayout();
  const at = useCueFrame(stat.cue, index);
  const p = useProgress(at + 4, 30);
  const ring = useAppear(at);
  const color = [theme.accent, theme.accent2, theme.accent3][index % 3];
  return (
    <div
      style={{
        background: theme.surface,
        border: `${2 * u}px solid ${theme.line}`,
        borderRadius: 32 * u,
        padding: `${44 * u}px ${30 * u}px`,
        textAlign: "center",
        opacity: ring,
        transform: `scale(${0.8 + 0.2 * ring})`,
      }}
    >
      <div style={{ fontSize: 96 * u, fontWeight: 800, color, letterSpacing: -2 * u }}>{countingText(stat.display, p)}</div>
      <div style={{ fontSize: 32 * u, marginTop: 10 * u, lineHeight: 1.3 }}>{renderFormula(stat.label)}</div>
    </div>
  );
};

/* ───────────────────────── ComparisonScene ───────────────────────── */

export const ComparisonScene: React.FC<{ scene: SceneOf<"comparison"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const active = useActiveSegment();
  const cols = portrait ? "1fr 1fr" : "0.9fr 1fr 1fr";
  const header = (label: string, color: string, delay: number) => (
    <Reveal delay={delay} from="top">
      <div
        style={{
          background: color,
          color: "#fff",
          borderRadius: 24 * u,
          padding: `${20 * u}px ${24 * u}px`,
          fontSize: (portrait ? 38 : 40) * u,
          fontWeight: 800,
          textAlign: "center",
        }}
      >
        {label}
      </div>
    </Reveal>
  );
  return (
    <div>
      <SceneHeading>{scene.heading}</SceneHeading>
      <div style={{ display: "grid", gridTemplateColumns: cols, gap: 18 * u, alignItems: "stretch" }}>
        {!portrait && <div />}
        {header(scene.left, theme.accent, 4)}
        {header(scene.right, theme.accent2, 10)}
        {scene.rows.map((r, i) => (
          <ComparisonRow key={i} index={i} row={r} portrait={portrait} highlighted={active === (r.cue ?? i)} />
        ))}
      </div>
    </div>
  );
};

const ComparisonRow: React.FC<{ index: number; row: SceneOf<"comparison">["rows"][number]; portrait: boolean; highlighted: boolean }> = ({
  index,
  row,
  portrait,
  highlighted,
}) => {
  const theme = useTheme();
  const { u } = useLayout();
  const at = useCueFrame(row.cue, index);
  const cell = (text: string, color: string, delay: number): React.ReactNode => (
    <Reveal delay={delay} from="scale" style={{ display: "flex" }}>
      <div
        style={{
          flex: 1,
          background: highlighted ? `${color}18` : theme.surface,
          border: `${3 * u}px solid ${highlighted ? color : theme.line}`,
          borderRadius: 22 * u,
          padding: `${18 * u}px ${22 * u}px`,
          fontSize: (portrait ? 30 : 32) * u,
          lineHeight: 1.35,
          textAlign: "center",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span>{renderFormula(text)}</span>
      </div>
    </Reveal>
  );
  const criterion = (
    <Reveal delay={at} from="left" style={portrait ? { gridColumn: "1 / span 2" } : { display: "flex" }}>
      <div
        style={{
          fontSize: (portrait ? 28 : 32) * u,
          fontWeight: 700,
          color: theme.muted,
          display: "flex",
          alignItems: "center",
          padding: portrait ? `${12 * u}px 0 0` : 0,
          textTransform: portrait ? "uppercase" : undefined,
          letterSpacing: portrait ? 2 * u : undefined,
        }}
      >
        {row.criterion}
      </div>
    </Reveal>
  );
  return (
    <>
      {criterion}
      {cell(row.left, theme.accent, at + 4)}
      {cell(row.right, theme.accent2, at + 10)}
    </>
  );
};

/* ───────────────────────── FormulaScene ───────────────────────── */

export const FormulaScene: React.FC<{ scene: SceneOf<"formula"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const frame = useCurrentFrame();
  const tokens = scene.formula.split(/\s+/);
  const start = useCueFrame(0);
  const per = 7;
  const glow = interpolate(frame, [start + tokens.length * per, start + tokens.length * per + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div>
      <SceneHeading>{scene.heading}</SceneHeading>
      <div
        style={{
          background: theme.dark ? theme.surface : "#10262E",
          color: "#fff",
          borderRadius: 36 * u,
          padding: `${(portrait ? 60 : 56) * u}px ${40 * u}px`,
          textAlign: "center",
          fontSize: Math.min(portrait ? 64 : 84, (portrait ? 1050 : 2600) / Math.max(1, scene.formula.replace(/[_^{}\s]/g, "").length)) * u,
          whiteSpace: "nowrap",
          fontWeight: 600,
          letterSpacing: 1 * u,
          boxShadow: `0 0 ${80 * u * glow}px ${theme.accent}55`,
          lineHeight: 1.5,
        }}
      >
        {tokens.map((t, i) => (
          <FormulaToken key={i} token={t} at={start + 6 + i * per} isOp={/^(\+|->|=|→|<=>|-|×|÷)$/.test(t)} />
        ))}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: portrait ? "1fr 1fr" : `repeat(${scene.legend.length === 4 ? 4 : Math.min(3, Math.max(1, scene.legend.length))}, 1fr)`,
          gap: 18 * u,
          marginTop: 36 * u,
        }}
      >
        {scene.legend.map((l, i) => (
          <LegendItem key={i} index={i} item={l} />
        ))}
      </div>
    </div>
  );
};

const FormulaToken: React.FC<{ token: string; at: number; isOp: boolean }> = ({ token, at, isOp }) => {
  const theme = useTheme();
  const p = useAppear(at, 12);
  return (
    <span
      style={{
        display: "inline-block",
        margin: "0 0.18em",
        opacity: p,
        transform: `translateY(${(1 - p) * 30}px) scale(${0.7 + 0.3 * p})`,
        color: isOp ? theme.accent2 : "#fff",
      }}
    >
      {renderFormula(token)}
    </span>
  );
};

const LegendItem: React.FC<{ index: number; item: SceneOf<"formula">["legend"][number] }> = ({ index, item }) => {
  const theme = useTheme();
  const { u } = useLayout();
  const at = useCueFrame(item.cue, index + 1);
  return (
    <Reveal delay={at} from="bottom">
      <div style={{ display: "flex", alignItems: "center", gap: 18 * u, background: theme.surface, border: `${2 * u}px solid ${theme.line}`, borderRadius: 20 * u, padding: `${16 * u}px ${22 * u}px` }}>
        <span style={{ fontSize: 40 * u, fontWeight: 800, color: theme.accent, minWidth: 110 * u, textAlign: "center" }}>{renderFormula(item.symbol)}</span>
        <span style={{ fontSize: 30 * u, lineHeight: 1.3 }}>{item.meaning}</span>
      </div>
    </Reveal>
  );
};

/* ───────────────────────── IllustrationScene ───────────────────────── */

export const IllustrationScene: React.FC<{ scene: SceneOf<"illustration"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const draw = useProgress(4, 50);
  const size = (portrait ? 820 : 640) * u;
  const art = (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <Illustration name={scene.illustration} progress={draw} theme={theme} size={size} />
      {scene.labels.map((l, i) => (
        <IllustrationLabel key={i} index={i} label={l} size={size} />
      ))}
    </div>
  );
  return (
    <div>
      <SceneHeading>{scene.heading}</SceneHeading>
      <div style={{ display: "flex", flexDirection: portrait ? "column" : "row", alignItems: "center", gap: 60 * u, justifyContent: "center" }}>
        {art}
        {scene.caption && (
          <Reveal delay={20} from={portrait ? "bottom" : "right"}>
            <div style={{ fontSize: (portrait ? 38 : 40) * u, lineHeight: 1.45, maxWidth: portrait ? "100%" : 820 * u, color: theme.ink }}>
              {renderFormula(scene.caption)}
            </div>
          </Reveal>
        )}
      </div>
    </div>
  );
};

const IllustrationLabel: React.FC<{ index: number; label: SceneOf<"illustration">["labels"][number]; size: number }> = ({ index, label, size }) => {
  const theme = useTheme();
  const { u } = useLayout();
  const at = useCueFrame(label.cue, index);
  const p = useAppear(at);
  const x = (label.x / 100) * size;
  const y = (label.y / 100) * size;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -50%) scale(${p})`, opacity: p }}>
      <div
        style={{
          whiteSpace: "nowrap",
          background: theme.ink,
          color: theme.bg,
          fontSize: 28 * u,
          fontWeight: 700,
          padding: `${10 * u}px ${20 * u}px`,
          borderRadius: 999,
          boxShadow: `0 ${8 * u}px ${24 * u}px rgba(0,0,0,0.25)`,
          border: `${3 * u}px solid ${theme.accent2}`,
        }}
      >
        {renderFormula(label.text)}
      </div>
    </div>
  );
};
