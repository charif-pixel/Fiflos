import type { Scenario } from "../scenario/schema";

export type Theme = {
  name: string;
  dark: boolean;
  bg: string;
  bg2: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accent2: string;
  accent3: string;
  success: string;
  danger: string;
  highlight: string;
  /** Couleur des formes décoratives du fond. */
  blob: [string, string, string];
};

export const THEME_TOKENS: Record<Scenario["meta"]["theme"], Theme> = {
  // Clair, frais : bleu lagune + orange.
  lagune: {
    name: "Lagune",
    dark: false,
    bg: "#F3F7F6",
    bg2: "#E4EFEC",
    surface: "#FFFFFF",
    ink: "#0E2A33",
    muted: "#557079",
    line: "#CFE0DC",
    accent: "#0F8B8D",
    accent2: "#F2994A",
    accent3: "#3D5AFE",
    success: "#1E9E5A",
    danger: "#D64545",
    highlight: "#FFD166",
    blob: ["#0F8B8D22", "#F2994A1F", "#3D5AFE14"],
  },
  // Chaud, terre : terracotta + vert.
  savane: {
    name: "Savane",
    dark: false,
    bg: "#FBF4E8",
    bg2: "#F3E6CF",
    surface: "#FFFDF8",
    ink: "#2B1D12",
    muted: "#7A6250",
    line: "#EAD9BC",
    accent: "#C8553D",
    accent2: "#2A9D8F",
    accent3: "#E9A23B",
    success: "#2A9D8F",
    danger: "#B23A2B",
    highlight: "#F6C85F",
    blob: ["#C8553D1F", "#2A9D8F1C", "#E9A23B26"],
  },
  // Sombre, « tableau noir » : idéal pour la nuit et les écrans OLED.
  ardoise: {
    name: "Ardoise",
    dark: true,
    bg: "#121E27",
    bg2: "#182A35",
    surface: "#1E3340",
    ink: "#F1F5F2",
    muted: "#9DB3BC",
    line: "#2E4756",
    accent: "#4FD1C5",
    accent2: "#FBBF24",
    accent3: "#F472B6",
    success: "#4ADE80",
    danger: "#F87171",
    highlight: "#FBBF2455",
    blob: ["#4FD1C51A", "#FBBF2414", "#F472B614"],
  },
};

export const FONT_FAMILY = "Lexend, Inter, sans-serif";
