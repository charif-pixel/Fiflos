import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { baseText, Pill, useActiveSegment, useLayout, useScene, useTheme } from "./core";

/** Fond animé : grandes formes douces qui dérivent lentement. */
export const Backdrop: React.FC<{ seed: number }> = ({ seed }) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const { width, height, u } = useLayout();
  const t = frame / 30;
  const blobs = [0, 1, 2].map((i) => {
    const a = seed * 1.7 + i * 2.1;
    const x = (0.15 + 0.7 * ((Math.sin(a) + 1) / 2)) * width + Math.sin(t * 0.35 + a) * 60 * u;
    const y = (0.15 + 0.7 * ((Math.cos(a * 1.3) + 1) / 2)) * height + Math.cos(t * 0.3 + a) * 50 * u;
    const r = (520 + i * 140) * u;
    return { x, y, r, color: theme.blob[i] };
  });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${theme.bg} 0%, ${theme.bg2} 100%)` }}>
      {blobs.map((b, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: b.x - b.r / 2,
            top: b.y - b.r / 2,
            width: b.r,
            height: b.r,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${b.color} 0%, transparent 70%)`,
          }}
        />
      ))}
      {/* trame de points discrète */}
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${theme.line} ${1.6 * u}px, transparent ${1.6 * u}px)`,
          backgroundSize: `${44 * u}px ${44 * u}px`,
          opacity: 0.5,
        }}
      />
    </AbsoluteFill>
  );
};

const BookIcon: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" />
    <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
  </svg>
);

/** Rappel permanent de l'origine de la scène dans le cours. */
const SourceBadge: React.FC = () => {
  const { scene } = useScene();
  const theme = useTheme();
  const { u } = useLayout();
  const pages = scene.source.pages;
  const label = pages.length > 1 ? `p. ${pages[0]}–${pages[pages.length - 1]}` : `p. ${pages[0]}`;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 * u, fontSize: 22 * u, color: theme.muted, fontWeight: 500 }}>
      <BookIcon size={26 * u} color={theme.accent} />
      <span>
        Ton cours · {scene.source.chapter} · {label}
      </span>
    </div>
  );
};

/**
 * Découpe une phrase en morceaux courts (2 lignes maximum à l'écran), coupés
 * de préférence après une ponctuation. Chaque morceau reste affiché pendant
 * une part de la durée proportionnelle à sa longueur.
 */
const SMALL_WORDS = /^(de|du|des|la|le|les|l'|d'|un|une|à|au|aux|et|ou|en|par|pour|sur|dans|avec|son|sa|ses|leur|leurs|ce|cette|qui|que|ne|se)$/i;

export function subtitleChunks(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      // ne jamais finir un morceau sur un petit mot (« de », « la », « l' »…)
      const parts = cur.split(" ");
      const carry: string[] = [];
      while (parts.length > 1 && SMALL_WORDS.test(parts[parts.length - 1])) carry.unshift(parts.pop()!);
      chunks.push(parts.join(" "));
      cur = [...carry, w].join(" ");
    } else {
      cur = next;
      // coupe naturelle après une ponctuation forte si le morceau est déjà bien rempli
      if (/[.;:!?]$/.test(w) && cur.length > maxChars * 0.55) {
        chunks.push(cur);
        cur = "";
      }
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

const Subtitles: React.FC = () => {
  const { timing } = useScene();
  const theme = useTheme();
  const { u, portrait } = useLayout();
  const frame = useCurrentFrame();
  const idx = useActiveSegment();
  if (idx < 0) return null;
  const seg = timing.segments[idx];
  const end = seg.from + seg.duration + 6;
  const opacity = interpolate(frame, [seg.from, seg.from + 6, end - 4, end], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const chunks = subtitleChunks(seg.text, portrait ? 70 : 110);
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const elapsed = (frame - seg.from) / Math.max(1, seg.duration);
  let acc = 0;
  let chunk = chunks[chunks.length - 1];
  for (const c of chunks) {
    acc += c.length / total;
    if (elapsed < acc) {
      chunk = c;
      break;
    }
  }
  return (
    <div
      style={{
        position: "absolute",
        left: portrait ? 60 * u : 220 * u,
        right: portrait ? 60 * u : 220 * u,
        bottom: portrait ? 230 * u : 92 * u,
        display: "flex",
        justifyContent: "center",
        opacity,
      }}
    >
      <div
        style={{
          background: theme.dark ? "rgba(0,0,0,0.55)" : "rgba(14,30,36,0.82)",
          color: "#fff",
          fontSize: (portrait ? 36 : 30) * u,
          lineHeight: 1.35,
          fontWeight: 500,
          padding: `${14 * u}px ${28 * u}px`,
          borderRadius: 18 * u,
          textAlign: "center",
          maxWidth: "100%",
        }}
      >
        {chunk}
      </div>
    </div>
  );
};

/**
 * Cadre commun à toutes les scènes : fond, zone de contenu, signalements de
 * fidélité (exemple fictif, analogie), source et sous-titres.
 */
export const SceneShell: React.FC<{ children: React.ReactNode; subtitles: boolean; center?: boolean }> = ({
  children,
  subtitles,
  center,
}) => {
  const { scene, theme, index } = useScene();
  const { u, portrait } = useLayout();
  const frame = useCurrentFrame();
  const badgeIn = interpolate(frame, [10, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const padX = portrait ? 70 * u : 120 * u;
  return (
    <AbsoluteFill style={baseText(theme)}>
      <Backdrop seed={index + 1} />
      <AbsoluteFill
        style={{
          padding: portrait ? `${200 * u}px ${padX}px ${430 * u}px` : `${90 * u}px ${padX}px ${230 * u}px`,
          display: "flex",
          flexDirection: "column",
          justifyContent: center === false ? "flex-start" : "center",
        }}
      >
        {children}
      </AbsoluteFill>

      {/* Signalements obligatoires */}
      <div
        style={{
          position: "absolute",
          top: portrait ? 90 * u : 40 * u,
          right: padX,
          display: "flex",
          gap: 12 * u,
          opacity: badgeIn,
        }}
      >
        {scene.fictionalExamples.length > 0 && <Pill color={theme.accent2}>Exemple fictif · pas dans le cours</Pill>}
        {scene.analogies.length > 0 && <Pill color={theme.accent3}>Comparaison pour t'aider</Pill>}
      </div>

      <div style={{ position: "absolute", left: padX, bottom: portrait ? 120 * u : 34 * u, opacity: badgeIn }}>
        <SourceBadge />
      </div>
      {subtitles && <Subtitles />}
    </AbsoluteFill>
  );
};
