import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { evolvePath } from "@remotion/paths";
import type { SceneOf } from "../scenario/schema";
import { renderFormula, SceneHeading, useActiveSegment, useAppear, useCueFrame, useLayout, useProgress, useTheme } from "../components/core";

/* Flèche animée qui se dessine de (x1,y1) vers (x2,y2). */
const Arrow: React.FC<{ x1: number; y1: number; x2: number; y2: number; at: number; color: string; width: number; bend?: number }> = ({
  x1,
  y1,
  x2,
  y2,
  at,
  color,
  width,
  bend = 0,
}) => {
  const p = useProgress(at, 20);
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend;
  const my = (y1 + y2) / 2 + (x2 - x1) * bend;
  const d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
  const evo = evolvePath(p, d);
  const ang = Math.atan2(y2 - my, x2 - mx);
  const h = width * 4.2;
  const head = [
    [x2, y2],
    [x2 - h * Math.cos(ang - 0.45), y2 - h * Math.sin(ang - 0.45)],
    [x2 - h * Math.cos(ang + 0.45), y2 - h * Math.sin(ang + 0.45)],
  ]
    .map((pt) => pt.join(","))
    .join(" ");
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={evo.strokeDasharray} strokeDashoffset={evo.strokeDashoffset} />
      <polygon points={head} fill={color} opacity={interpolate(p, [0.85, 1], [0, 1], { extrapolateLeft: "clamp" })} />
    </g>
  );
};

/* ───────────────────────── DiagramScene ───────────────────────── */

export const DiagramScene: React.FC<{ scene: SceneOf<"diagram"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const W = (portrait ? 940 : 1680) * u;
  const H = (portrait ? 1080 : 640) * u;
  const allIn = scene.nodes.every((n) => (n.side ?? (scene.direction === "out" ? "out" : "in")) === "in");
  const allOut = scene.nodes.every((n) => (n.side ?? (scene.direction === "out" ? "out" : "in")) === "out");
  // Un seul sens : le cercle central se décale pour équilibrer la composition.
  const shift = allIn ? 0.66 : allOut ? 0.34 : 0.5;
  const cx = portrait ? W / 2 : W * shift;
  const cy = portrait ? H * shift : H / 2;
  const R = (portrait ? 150 : 150) * u;
  const nodeW = (portrait ? 430 : 400) * u;
  const nodeH = 130 * u;

  const nodes = scene.nodes.map((n, i) => ({ ...n, side: n.side ?? (scene.direction === "out" ? "out" : "in"), i }));
  const ins = nodes.filter((n) => n.side === "in");
  const outs = nodes.filter((n) => n.side === "out");

  // Position des nœuds : colonnes (paysage) ou rangées (portrait), entrées d'un côté, sorties de l'autre.
  type Placed = (typeof nodes)[number] & { x: number; y: number };
  const place = (group: typeof nodes, before: boolean): Placed[] =>
    group.map((n, k) => {
      const count = group.length;
      if (portrait) {
        const cols = Math.min(2, count);
        const row = Math.floor(k / cols);
        const col = k % cols;
        const rowCount = Math.ceil(count / cols);
        const inRow = Math.min(cols, count - row * cols);
        const x = inRow === 1 ? W / 2 : (W / inRow) * (col + 0.5);
        const y = before
          ? (allIn ? H * 0.12 : nodeH / 2) + row * (nodeH + 30 * u)
          : (allOut ? H * 0.88 : H - nodeH / 2) - (rowCount - 1 - row) * (nodeH + 30 * u);
        return { ...n, x, y };
      }
      const x = before ? (allIn ? W * 0.18 : nodeW / 2) : allOut ? W * 0.82 : W - nodeW / 2;
      const gap = H / count;
      return { ...n, x, y: gap * (k + 0.5) };
    });
  const placed = [...place(ins, true), ...place(outs, false)].sort((a, b) => a.i - b.i);
  const centerAt = 6;
  const centerP = useAppear(centerAt);
  const frame = useCurrentFrame();
  const pulse = 1 + 0.025 * Math.sin(frame / 12);

  return (
    <div>
      <SceneHeading>{scene.heading}</SceneHeading>
      <div style={{ position: "relative", width: W, height: H, margin: "0 auto" }}>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          {placed.map((n) => {
            // point d'accroche sur le bord du nœud et du cercle central
            const dx = cx - n.x;
            const dy = cy - n.y;
            const len = Math.hypot(dx, dy);
            const ux = dx / len;
            const uy = dy / len;
            const edge = portrait ? nodeH / 2 / Math.max(0.2, Math.abs(uy)) : nodeW / 2 / Math.max(0.2, Math.abs(ux));
            const nodeEdge = Math.min(edge, len - R - 20 * u);
            const a = { x: n.x + ux * nodeEdge, y: n.y + uy * nodeEdge };
            const b = { x: cx - ux * (R + 14 * u), y: cy - uy * (R + 14 * u) };
            const color = n.side === "in" ? theme.accent : theme.accent2;
            return n.side === "in" ? (
              <ArrowAt key={n.i} cue={n.cue} index={n.i} from={a} to={b} color={color} u={u} bend={0.08} />
            ) : (
              <ArrowAt key={n.i} cue={n.cue} index={n.i} from={b} to={a} color={color} u={u} bend={-0.08} />
            );
          })}
        </svg>
        <div
          style={{
            position: "absolute",
            left: cx - R,
            top: cy - R,
            width: R * 2,
            height: R * 2,
            borderRadius: "50%",
            background: `radial-gradient(circle at 35% 30%, ${theme.accent}, ${shade(theme.accent)})`,
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            fontWeight: 700,
            fontSize: 40 * u,
            padding: 24 * u,
            boxShadow: `0 0 0 ${16 * u}px ${theme.accent}22, 0 ${20 * u}px ${60 * u}px ${theme.accent}55`,
            transform: `scale(${centerP * pulse})`,
            lineHeight: 1.15,
          }}
        >
          {scene.center}
        </div>
        {placed.map((n) => (
          <DiagramNode key={n.i} node={n} w={nodeW} h={nodeH} />
        ))}
      </div>
    </div>
  );
};

const ArrowAt: React.FC<{
  cue?: number;
  index: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  color: string;
  u: number;
  bend: number;
}> = ({ cue, index, from, to, color, u, bend }) => {
  const at = useCueFrame(cue, index);
  return <Arrow x1={from.x} y1={from.y} x2={to.x} y2={to.y} at={at + 10} color={color} width={6 * u} bend={bend} />;
};

const DiagramNode: React.FC<{
  node: { label: string; detail?: string; cue?: number; i: number; x: number; y: number; side: string };
  w: number;
  h: number;
}> = ({ node, w, h }) => {
  const theme = useTheme();
  const { u } = useLayout();
  const at = useCueFrame(node.cue, node.i);
  const p = useAppear(at);
  const color = node.side === "in" ? theme.accent : theme.accent2;
  return (
    <div
      style={{
        position: "absolute",
        left: node.x - w / 2,
        top: node.y - h / 2,
        width: w,
        minHeight: h,
        background: theme.surface,
        borderRadius: 26 * u,
        border: `${3 * u}px solid ${color}`,
        boxShadow: `0 ${14 * u}px ${36 * u}px rgba(0,0,0,${theme.dark ? 0.35 : 0.08})`,
        padding: `${16 * u}px ${22 * u}px`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        textAlign: "center",
        opacity: p,
        transform: `scale(${0.6 + 0.4 * p})`,
      }}
    >
      <div style={{ fontSize: 36 * u, fontWeight: 700, color }}>{renderFormula(node.label)}</div>
      {node.detail && <div style={{ fontSize: 24 * u, color: theme.muted, marginTop: 6 * u, lineHeight: 1.3 }}>{node.detail}</div>}
    </div>
  );
};

function shade(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 50);
  const g = Math.max(0, ((n >> 8) & 255) - 50);
  const b = Math.max(0, (n & 255) - 50);
  return `rgb(${r},${g},${b})`;
}

/* ───────────────────────── ProcessScene ───────────────────────── */

export const ProcessScene: React.FC<{ scene: SceneOf<"process"> }> = ({ scene }) => {
  const { u, portrait } = useLayout();
  const active = useActiveSegment();
  const n = scene.steps.length;
  const vertical = portrait || n > 4;
  return (
    <div>
      <SceneHeading>{scene.heading}</SceneHeading>
      <div
        style={{
          display: "flex",
          flexDirection: vertical ? "column" : "row",
          gap: (vertical ? 22 : 28) * u,
          alignItems: "stretch",
        }}
      >
        {scene.steps.map((s, i) => (
          <ProcessStep key={i} index={i} step={s} nextCue={scene.steps[i + 1]?.cue ?? i + 1} last={i === n - 1} vertical={vertical} active={stepIsActive(scene.steps, i, active)} />
        ))}
      </div>
    </div>
  );
};

function stepIsActive(steps: { cue?: number }[], i: number, active: number) {
  const mine = steps[i].cue ?? i;
  const next = i + 1 < steps.length ? (steps[i + 1].cue ?? i + 1) : Infinity;
  return active >= mine && active < next;
}

const ProcessStep: React.FC<{
  index: number;
  step: { label: string; detail?: string; cue?: number };
  nextCue: number;
  last: boolean;
  vertical: boolean;
  active: boolean;
}> = ({ index, step, nextCue, last, vertical, active }) => {
  const theme = useTheme();
  const { u } = useLayout();
  const at = useCueFrame(step.cue, index);
  const p = useAppear(at);
  // le trait vers l'étape suivante se dessine quand celle-ci apparaît
  const nextAt = useCueFrame(nextCue, index + 1);
  const link = useProgress(nextAt - 6, 12);
  const color = [theme.accent, theme.accent3, theme.accent2][index % 3];
  return (
    <div style={{ flex: 1, position: "relative", opacity: Math.min(1, p * 1.3), transform: `translateY(${(1 - p) * 40 * u}px)` }}>
      <div
        style={{
          display: "flex",
          flexDirection: vertical ? "row" : "column",
          gap: 24 * u,
          alignItems: vertical ? "center" : "flex-start",
          background: active ? `${color}14` : theme.surface,
          border: `${3 * u}px solid ${active ? color : theme.line}`,
          borderRadius: 28 * u,
          padding: vertical ? `${22 * u}px ${28 * u}px` : `${34 * u}px ${30 * u}px`,
          height: "100%",
          boxSizing: "border-box",
          transform: active ? `scale(1.02)` : undefined,
        }}
      >
        <div
          style={{
            width: 76 * u,
            height: 76 * u,
            borderRadius: "50%",
            background: color,
            color: "#fff",
            fontSize: 38 * u,
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {/* numéro d'étape : repère visuel, pas une donnée du cours */}
          {index + 1}
        </div>
        <div>
          <div style={{ fontSize: 36 * u, fontWeight: 700, lineHeight: 1.2 }}>{renderFormula(step.label)}</div>
          {step.detail && <div style={{ fontSize: 28 * u, color: theme.muted, lineHeight: 1.4, marginTop: 10 * u }}>{renderFormula(step.detail)}</div>}
        </div>
      </div>
      {!last && (
        <div
          style={
            vertical
              ? { position: "absolute", left: 66 * u, bottom: -22 * u, width: 6 * u, height: 22 * u * link, background: color }
              : { position: "absolute", right: -28 * u, top: "50%", height: 6 * u, width: 28 * u * link, background: color }
          }
        />
      )}
    </div>
  );
};

/* ───────────────────────── TimelineScene ───────────────────────── */

export const TimelineScene: React.FC<{ scene: SceneOf<"timeline"> }> = ({ scene }) => {
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const n = scene.events.length;
  const lineP = useProgress(4, 30);
  if (portrait) {
    return (
      <div>
        <SceneHeading>{scene.heading}</SceneHeading>
        <div style={{ position: "relative", paddingLeft: 90 * u }}>
          <div style={{ position: "absolute", left: 30 * u, top: 0, bottom: 0, width: 6 * u, background: theme.line, transform: `scaleY(${lineP})`, transformOrigin: "top" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 30 * u }}>
            {scene.events.map((e, i) => (
              <TimelineEvent key={i} index={i} ev={e} vertical />
            ))}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div>
      <SceneHeading>{scene.heading}</SceneHeading>
      <div style={{ position: "relative", marginTop: 40 * u }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 150 * u, height: 6 * u, background: theme.line, transform: `scaleX(${lineP})`, transformOrigin: "left", borderRadius: 6 * u }} />
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${n}, 1fr)`, gap: 24 * u }}>
          {scene.events.map((e, i) => (
            <TimelineEvent key={i} index={i} ev={e} vertical={false} />
          ))}
        </div>
      </div>
    </div>
  );
};

const TimelineEvent: React.FC<{ index: number; ev: { date: string; label: string; detail?: string; cue?: number }; vertical: boolean }> = ({
  index,
  ev,
  vertical,
}) => {
  const theme = useTheme();
  const { u } = useLayout();
  const at = useCueFrame(ev.cue, index);
  const p = useAppear(at);
  const active = useActiveSegment() === (ev.cue ?? index);
  const color = [theme.accent, theme.accent2, theme.accent3][index % 3];
  const dot = (
    <div
      style={{
        width: 40 * u,
        height: 40 * u,
        borderRadius: "50%",
        background: color,
        border: `${8 * u}px solid ${theme.bg}`,
        boxShadow: active ? `0 0 0 ${10 * u}px ${color}33` : undefined,
        transform: `scale(${p})`,
      }}
    />
  );
  if (vertical) {
    return (
      <div style={{ position: "relative", opacity: p, transform: `translateX(${(1 - p) * 40 * u}px)` }}>
        <div style={{ position: "absolute", left: -80 * u, top: 10 * u }}>{dot}</div>
        <div style={{ fontSize: 50 * u, fontWeight: 800, color }}>{ev.date}</div>
        <div style={{ fontSize: 36 * u, fontWeight: 600, marginTop: 4 * u }}>{ev.label}</div>
        {ev.detail && <div style={{ fontSize: 28 * u, color: theme.muted, marginTop: 6 * u, lineHeight: 1.35 }}>{ev.detail}</div>}
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", opacity: p }}>
      <div style={{ height: 110 * u, display: "flex", alignItems: "flex-end", fontSize: 54 * u, fontWeight: 800, color, transform: `translateY(${(1 - p) * -30 * u}px)` }}>
        {ev.date}
      </div>
      <div style={{ height: 80 * u, display: "flex", alignItems: "center" }}>{dot}</div>
      <div style={{ transform: `translateY(${(1 - p) * 30 * u}px)` }}>
        <div style={{ fontSize: 32 * u, fontWeight: 700, lineHeight: 1.25 }}>{ev.label}</div>
        {ev.detail && <div style={{ fontSize: 25 * u, color: theme.muted, marginTop: 10 * u, lineHeight: 1.4 }}>{ev.detail}</div>}
      </div>
    </div>
  );
};

