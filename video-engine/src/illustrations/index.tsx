import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { evolvePath } from "@remotion/paths";
import type { Theme } from "../theme/themes";
import type { ILLUSTRATIONS } from "../scenario/schema";

/**
 * Illustrations vectorielles animées, dessinées en code : aucune image
 * externe, aucun droit d'auteur tiers, rendu net à toute taille.
 * `progress` (0 → 1) pilote le dessin progressif ; l'image courante anime
 * les mouvements continus (balancement, rayons, bulles).
 */

type Props = { progress: number; theme: Theme; frame: number };

const seg = (p: number, i: number, n: number) => interpolate(p, [(i / n) * 0.75, (i / n) * 0.75 + 0.25], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const Draw: React.FC<{ d: string; p: number; stroke: string; w?: number; fill?: string; fillP?: number }> = ({ d, p, stroke, w = 4, fill = "none", fillP = 0 }) => {
  const e = evolvePath(p, d);
  return (
    <path
      d={d}
      stroke={stroke}
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={fill}
      fillOpacity={fillP}
      strokeDasharray={e.strokeDasharray}
      strokeDashoffset={e.strokeDashoffset}
    />
  );
};

const GREEN = "#3BA55C";
const GREEN_D = "#257A3E";
const GREEN_L = "#8FD694";
const SUN = "#FFC145";
const WATER = "#4FA3E0";
const SOIL = "#8B5E3C";

const Sun: React.FC<Props & { cx?: number; cy?: number; r?: number }> = ({ progress, frame, cx = 200, cy = 200, r = 70 }) => {
  const p = seg(progress, 0, 2);
  const rays = seg(progress, 1, 2);
  return (
    <g>
      <g transform={`rotate(${frame * 0.6} ${cx} ${cy})`} opacity={rays}>
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const r1 = r * 1.3;
          const r2 = r * (1.65 + 0.1 * Math.sin(frame / 8 + i));
          return <line key={i} x1={cx + Math.cos(a) * r1} y1={cy + Math.sin(a) * r1} x2={cx + Math.cos(a) * r2} y2={cy + Math.sin(a) * r2} stroke={SUN} strokeWidth={r * 0.12} strokeLinecap="round" />;
        })}
      </g>
      <circle cx={cx} cy={cy} r={r * p} fill={SUN} />
      <circle cx={cx - r * 0.3} cy={cy - r * 0.3} r={r * 0.35 * p} fill="#FFE29A" />
    </g>
  );
};

const Leaf: React.FC<Props> = ({ progress, frame }) => {
  const sway = Math.sin(frame / 25) * 3;
  const outline = "M 80 330 C 60 220, 140 90, 330 70 C 330 250, 220 340, 80 330 Z";
  const veins = ["M 80 330 C 160 250, 240 160, 320 80", "M 150 270 C 150 230, 140 200, 130 170", "M 200 220 C 210 180, 215 160, 230 130", "M 150 270 C 190 270, 220 260, 260 240", "M 210 210 C 240 210, 270 195, 300 170"];
  return (
    <g transform={`rotate(${sway} 80 330)`}>
      <Draw d={outline} p={seg(progress, 0, 3)} stroke={GREEN_D} w={6} fill={GREEN} fillP={seg(progress, 1, 3) * 0.95} />
      {veins.map((d, i) => (
        <Draw key={i} d={d} p={seg(progress, 1 + i * 0.3, 3)} stroke={GREEN_L} w={i === 0 ? 6 : 4} />
      ))}
      <circle cx={250} cy={140} r={10 * seg(progress, 2, 3)} fill="#fff" opacity={0.35} />
      <path d="M 80 330 L 50 370" stroke={GREEN_D} strokeWidth={8} strokeLinecap="round" opacity={seg(progress, 0, 3)} />
    </g>
  );
};

const Plant: React.FC<Props> = (props) => {
  const { progress, frame } = props;
  const sway = Math.sin(frame / 30) * 2;
  const g = seg(progress, 0, 4);
  return (
    <g>
      {/* sol */}
      <rect x={20} y={260} width={360} height={130} rx={20} fill={SOIL} opacity={0.25 * g + 0.05} />
      <line x1={20} y1={260} x2={380} y2={260} stroke={SOIL} strokeWidth={5} opacity={g} />
      {/* racines */}
      {["M 200 260 C 200 300, 190 330, 170 370", "M 200 270 C 215 300, 240 320, 260 360", "M 198 290 C 180 300, 150 310, 130 330", "M 202 300 C 220 320, 230 330, 235 345"].map((d, i) => (
        <Draw key={i} d={d} p={seg(progress, 1 + i * 0.2, 4)} stroke="#B07B4F" w={4} />
      ))}
      <g transform={`rotate(${sway} 200 260)`}>
        <Draw d="M 200 260 C 195 200, 205 150, 200 90" p={seg(progress, 1, 4)} stroke={GREEN_D} w={8} />
        <Draw d="M 200 190 C 160 170, 120 175, 95 150 C 130 135, 175 145, 200 190 Z" p={seg(progress, 2, 4)} stroke={GREEN_D} w={4} fill={GREEN} fillP={seg(progress, 2.5, 4)} />
        <Draw d="M 201 150 C 240 125, 280 130, 305 105 C 270 92, 225 105, 201 150 Z" p={seg(progress, 2.3, 4)} stroke={GREEN_D} w={4} fill={GREEN} fillP={seg(progress, 2.8, 4)} />
        <Draw d="M 200 100 C 185 80, 185 60, 200 40 C 215 60, 215 80, 200 100 Z" p={seg(progress, 2.6, 4)} stroke={GREEN_D} w={4} fill={GREEN_L} fillP={seg(progress, 3, 4)} />
      </g>
      <g opacity={seg(progress, 3, 4)}>
        <Sun {...props} cx={330} cy={50} r={26} progress={1} />
      </g>
      {/* gouttes d'eau absorbées */}
      {[0, 1, 2].map((i) => {
        const t = ((frame / 40 + i / 3) % 1) as number;
        return <circle key={i} cx={150 + i * 50} cy={380 - t * 110} r={6} fill={WATER} opacity={seg(progress, 3, 4) * (1 - t)} />;
      })}
    </g>
  );
};

const Cell: React.FC<Props> = ({ progress, frame }) => {
  const chloros = [
    [110, 120, 20],
    [290, 110, -15],
    [95, 270, 35],
    [300, 290, 10],
    [200, 320, -5],
    [140, 190, 60],
  ];
  return (
    <g>
      <Draw d="M 50 60 Q 50 40 70 40 L 330 40 Q 350 40 350 60 L 350 340 Q 350 360 330 360 L 70 360 Q 50 360 50 340 Z" p={seg(progress, 0, 4)} stroke={GREEN_D} w={10} fill="#E8F6E9" fillP={seg(progress, 1, 4)} />
      <Draw d="M 65 72 Q 65 55 80 55 L 320 55 Q 335 55 335 72 L 335 328 Q 335 345 320 345 L 80 345 Q 65 345 65 328 Z" p={seg(progress, 1, 4)} stroke={GREEN} w={3} />
      <ellipse cx={215} cy={200} rx={90 * seg(progress, 2, 4)} ry={70 * seg(progress, 2, 4)} fill={WATER} opacity={0.28} />
      <circle cx={270} cy={190} r={32 * seg(progress, 2.4, 4)} fill="#9B6BD6" opacity={0.85} />
      <circle cx={262} cy={182} r={10 * seg(progress, 2.4, 4)} fill="#C9A7F0" />
      {chloros.map(([x, y, r], i) => {
        const s = seg(progress, 3 + i * 0.12, 4);
        const drift = Math.sin(frame / 20 + i) * 4;
        return (
          <g key={i} transform={`translate(${x + drift} ${y}) rotate(${r}) scale(${s})`}>
            <ellipse rx={30} ry={16} fill={GREEN} />
            <line x1={-16} y1={0} x2={16} y2={0} stroke={GREEN_L} strokeWidth={3} />
          </g>
        );
      })}
    </g>
  );
};

const Chloroplast: React.FC<Props> = ({ progress, frame }) => {
  const stacks = [110, 165, 220, 275];
  return (
    <g transform={`rotate(-12 200 200)`}>
      <Draw d="M 40 200 C 40 110, 360 110, 360 200 C 360 290, 40 290, 40 200 Z" p={seg(progress, 0, 3)} stroke={GREEN_D} w={8} fill={GREEN_L} fillP={seg(progress, 1, 3) * 0.6} />
      <Draw d="M 60 200 C 60 128, 340 128, 340 200 C 340 272, 60 272, 60 200 Z" p={seg(progress, 0.6, 3)} stroke={GREEN} w={3} />
      {stacks.map((x, i) => (
        <g key={i} opacity={seg(progress, 1.5 + i * 0.25, 3)}>
          {[0, 1, 2, 3, 4].map((k) => (
            <rect key={k} x={x - 20} y={168 + k * 13 + Math.sin(frame / 25 + i) * 2} width={40} height={10} rx={5} fill={GREEN_D} />
          ))}
        </g>
      ))}
      <path d="M 130 200 L 145 200 M 185 200 L 200 200 M 240 200 L 255 200" stroke={GREEN_D} strokeWidth={3} opacity={seg(progress, 2.6, 3)} />
    </g>
  );
};

const Book: React.FC<Props> = ({ progress, frame, theme }) => {
  const flip = (frame % 90) / 90;
  return (
    <g>
      <Draw d="M 200 110 C 160 85, 90 80, 40 95 L 40 320 C 90 305, 160 310, 200 335 Z" p={seg(progress, 0, 3)} stroke={theme.accent} w={6} fill={theme.surface} fillP={seg(progress, 1, 3)} />
      <Draw d="M 200 110 C 240 85, 310 80, 360 95 L 360 320 C 310 305, 240 310, 200 335 Z" p={seg(progress, 0.4, 3)} stroke={theme.accent} w={6} fill={theme.surface} fillP={seg(progress, 1.2, 3)} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={65} y1={140 + i * 35} x2={175} y2={150 + i * 35} stroke={theme.line} strokeWidth={6} strokeLinecap="round" opacity={seg(progress, 1.5 + i * 0.15, 3)} />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={225} y1={150 + i * 35} x2={335} y2={140 + i * 35} stroke={theme.line} strokeWidth={6} strokeLinecap="round" opacity={seg(progress, 1.8 + i * 0.15, 3)} />
      ))}
      <g opacity={seg(progress, 2.5, 3)} transform={`translate(200 0) scale(${Math.cos(flip * Math.PI)} 1) translate(-200 0)`}>
        <path d="M 200 110 C 240 85, 310 80, 360 95 L 360 320 C 310 305, 240 310, 200 335 Z" fill={theme.accent2} opacity={0.25} />
      </g>
    </g>
  );
};

const Flask: React.FC<Props> = ({ progress, frame, theme }) => {
  const liquid = seg(progress, 1.5, 3);
  return (
    <g>
      <Draw d="M 160 50 L 240 50 M 170 50 L 170 150 L 80 340 Q 75 360 95 360 L 305 360 Q 325 360 320 340 L 230 150 L 230 50" p={seg(progress, 0, 3)} stroke={theme.ink} w={7} />
      <clipPath id="flaskclip">
        <path d="M 170 150 L 80 340 Q 75 360 95 360 L 305 360 Q 325 360 320 340 L 230 150 Z" />
      </clipPath>
      <g clipPath="url(#flaskclip)">
        <rect x={60} y={360 - 140 * liquid} width={280} height={160} fill={theme.accent} opacity={0.7} />
        {[0, 1, 2, 3, 4].map((i) => {
          const t = (frame / 50 + i / 5) % 1;
          return <circle key={i} cx={130 + i * 35} cy={350 - t * 130} r={6 + (i % 3) * 3} fill="#fff" opacity={liquid * (1 - t) * 0.8} />;
        })}
      </g>
    </g>
  );
};

const Globe: React.FC<Props> = ({ progress, frame, theme }) => {
  const s = seg(progress, 0, 3);
  const spin = (frame * 0.6) % 360;
  return (
    <g>
      <ellipse cx={200} cy={200} rx={180} ry={50} fill="none" stroke={theme.accent2} strokeWidth={3} strokeDasharray="6 10" opacity={seg(progress, 2, 3)} transform={`rotate(-18 200 200)`} />
      <circle cx={200} cy={200} r={140 * s} fill={WATER} />
      <clipPath id="globeclip">
        <circle cx={200} cy={200} r={140} />
      </clipPath>
      <g clipPath="url(#globeclip)" opacity={seg(progress, 1, 3)}>
        {[0, 280].map((off) => (
          <g key={off} transform={`translate(${((spin / 360) * 280 + off) % 560 - 280} 0)`}>
            <path d="M 120 120 C 150 100, 190 110, 200 140 C 210 170, 170 190, 150 220 C 130 250, 100 230, 95 190 C 90 160, 100 135, 120 120 Z" fill={GREEN} />
            <path d="M 240 170 C 270 160, 300 180, 295 220 C 290 260, 260 290, 240 280 C 225 260, 230 230, 225 210 C 220 190, 225 175, 240 170 Z" fill={GREEN} />
            <path d="M 170 270 C 190 265, 205 280, 195 300 C 180 310, 165 300, 170 270 Z" fill={GREEN} />
          </g>
        ))}
      </g>
      <circle cx={150} cy={150} r={40 * s} fill="#fff" opacity={0.15} />
    </g>
  );
};


const Calendar: React.FC<Props> = ({ progress, frame, theme }) => {
  const frameP = seg(progress, 0, 3);
  const cells = Array.from({ length: 12 });
  const active = Math.floor((frame / 18) % 12);
  return (
    <g>
      <Draw d="M 50 80 Q 50 60 70 60 L 330 60 Q 350 60 350 80 L 350 340 Q 350 360 330 360 L 70 360 Q 50 360 50 340 Z" p={frameP} stroke={theme.ink} w={6} fill={theme.surface} fillP={seg(progress, 1, 3)} />
      <rect x={50} y={60} width={300} height={60 * seg(progress, 1, 3)} rx={18} fill={theme.accent} />
      {[120, 280].map((x) => (
        <rect key={x} x={x - 7} y={40} width={14} height={45} rx={7} fill={theme.ink} opacity={frameP} />
      ))}
      {cells.map((_, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const p = seg(progress, 1.5 + i * 0.08, 3);
        const isEdge = i === 0 || i === 11;
        const on = i <= active;
        return (
          <rect
            key={i}
            x={72 + col * 66}
            y={140 + row * 68}
            width={56}
            height={54}
            rx={10}
            fill={isEdge ? theme.accent2 : on ? `${theme.accent}55` : theme.line}
            opacity={p}
            transform={`translate(${(1 - p) * 10} 0)`}
          />
        );
      })}
    </g>
  );
};

const Scale: React.FC<Props> = ({ progress, frame, theme }) => {
  const tilt = Math.sin(frame / 30) * 6 * seg(progress, 2, 3);
  return (
    <g>
      <Draw d="M 200 340 L 200 90" p={seg(progress, 0, 3)} stroke={theme.ink} w={10} />
      <Draw d="M 130 350 L 270 350" p={seg(progress, 0, 3)} stroke={theme.ink} w={14} />
      <circle cx={200} cy={85} r={14 * seg(progress, 0.5, 3)} fill={theme.accent2} />
      <g transform={`rotate(${tilt} 200 100)`} opacity={seg(progress, 1, 3)}>
        <line x1={70} y1={100} x2={330} y2={100} stroke={theme.ink} strokeWidth={8} strokeLinecap="round" />
        {[70, 330].map((x, i) => (
          <g key={x} transform={`rotate(${-tilt} ${x} 100)`}>
            <line x1={x} y1={100} x2={x - 40} y2={200} stroke={theme.muted} strokeWidth={3} />
            <line x1={x} y1={100} x2={x + 40} y2={200} stroke={theme.muted} strokeWidth={3} />
            <path d={`M ${x - 55} 200 Q ${x} 245 ${x + 55} 200 Z`} fill={i === 0 ? theme.accent : theme.accent3} />
          </g>
        ))}
      </g>
    </g>
  );
};

const Coins: React.FC<Props> = ({ progress, frame, theme }) => {
  const stacks = [
    [110, 5],
    [200, 8],
    [290, 3],
  ];
  return (
    <g>
      {stacks.map(([x, n], si) =>
        Array.from({ length: n }).map((_, k) => {
          const p = seg(progress, si * 0.6 + k * 0.12, 3);
          const y = 320 - k * 24 - (1 - p) * 60;
          return (
            <g key={`${si}-${k}`} opacity={p}>
              <ellipse cx={x} cy={y + 8} rx={50} ry={16} fill="#B7791F" />
              <ellipse cx={x} cy={y} rx={50} ry={16} fill={SUN} />
              <ellipse cx={x} cy={y} rx={32} ry={9} fill="none" stroke="#B7791F" strokeWidth={3} />
            </g>
          );
        }),
      )}
      <g opacity={seg(progress, 2.4, 3)} transform={`translate(0 ${Math.sin(frame / 15) * 6})`}>
        <circle cx={300} cy={110} r={44} fill={theme.accent} />
        <text x={300} y={126} textAnchor="middle" fontSize={46} fontWeight={800} fill="#fff" fontFamily="Lexend, sans-serif">
          F
        </text>
      </g>
    </g>
  );
};

const DocumentArt: React.FC<Props> = ({ progress, frame, theme }) => {
  return (
    <g>
      <Draw d="M 90 40 L 260 40 L 320 100 L 320 360 L 90 360 Z" p={seg(progress, 0, 3)} stroke={theme.ink} w={6} fill={theme.surface} fillP={seg(progress, 0.8, 3)} />
      <Draw d="M 260 40 L 260 100 L 320 100" p={seg(progress, 0.6, 3)} stroke={theme.ink} w={6} />
      <rect x={120} y={80} width={110 * seg(progress, 1, 3)} height={14} rx={7} fill={theme.accent} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={120} y={125 + i * 30} width={(i % 3 === 2 ? 120 : 170) * seg(progress, 1.3 + i * 0.12, 3)} height={10} rx={5} fill={theme.line} />
      ))}
      <g opacity={seg(progress, 2.3, 3)} transform={`rotate(${-12 + Math.sin(frame / 20) * 2} 265 310)`}>
        <circle cx={265} cy={310} r={42} fill="none" stroke={theme.accent2} strokeWidth={6} />
        <circle cx={265} cy={310} r={30} fill={`${theme.accent2}33`} />
        <path d="M 250 310 l 10 10 l 20 -22" stroke={theme.accent2} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  );
};

const Parliament: React.FC<Props> = ({ progress, theme }) => {
  return (
    <g>
      <Draw d="M 60 150 L 200 70 L 340 150 Z" p={seg(progress, 0, 3)} stroke={theme.ink} w={6} fill={theme.accent} fillP={seg(progress, 1, 3)} />
      <rect x={70} y={150} width={260} height={18 * seg(progress, 0.8, 3)} fill={theme.ink} />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={92 + i * 50} y={180} width={22} height={130 * seg(progress, 1.2 + i * 0.15, 3)} rx={4} fill={theme.muted} />
      ))}
      <rect x={55} y={315} width={290} height={20 * seg(progress, 2, 3)} rx={4} fill={theme.ink} />
      <rect x={40} y={340} width={320} height={20 * seg(progress, 2.2, 3)} rx={4} fill={theme.ink} />
    </g>
  );
};

const MAP: Record<(typeof ILLUSTRATIONS)[number], React.FC<Props>> = {
  leaf: Leaf,
  plant: Plant,
  sun: (p) => <Sun {...p} r={80} />,
  cell: Cell,
  chloroplast: Chloroplast,
  book: Book,
  flask: Flask,
  globe: Globe,
  calendar: Calendar,
  scale: Scale,
  coins: Coins,
  document: DocumentArt,
  parliament: Parliament,
};

export const Illustration: React.FC<{ name: (typeof ILLUSTRATIONS)[number]; progress: number; theme: Theme; size: number }> = ({ name, progress, theme, size }) => {
  const frame = useCurrentFrame();
  const C = MAP[name];
  return (
    <svg width={size} height={size} viewBox="0 0 400 400" style={{ overflow: "visible" }}>
      <circle cx={200} cy={200} r={190} fill={theme.surface} opacity={0.7} />
      <C progress={progress} theme={theme} frame={frame} />
    </svg>
  );
};
