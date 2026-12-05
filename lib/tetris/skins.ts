import type { SkinId } from "@/lib/skins";

export type TetrisPalette = {
  bg: string;
  grid: string;
  pieces: string[]; // índice = valor de celda; 0 = vacía
  shine: string; // franja superior de cada bloque
  hole: string; // cuadro interior pixelado; "" = sin él
  previewBg: string;
  glow: number; // shadowBlur; 0 = sin brillo
};

export const TETRIS_SKINS: Record<SkinId, TetrisPalette> = {
  clasico: {
    bg: "#1a1a25",
    grid: "#22222e",
    // prettier-ignore
    pieces: ["", "#4dd0e1", "#ffd54f", "#ba68c8", "#81c784", "#e57373", "#90caf9", "#ffb74d", "#9e9e9e"],
    shine: "rgba(255,255,255,0.12)",
    hole: "",
    previewBg: "rgba(10,10,20,0.6)",
    glow: 0,
  },
  neon: {
    bg: "#07040f",
    grid: "#1c1238",
    // prettier-ignore
    pieces: ["", "#00f5ff", "#f5ff00", "#b967ff", "#00ff88", "#ff2d55", "#3d7bff", "#ff8a00", "#ff4fd8"],
    shine: "rgba(255,255,255,0.35)",
    hole: "",
    previewBg: "rgba(0,0,0,0.7)",
    glow: 10,
  },
  retro: {
    bg: "#000000",
    grid: "#1d2b53",
    // prettier-ignore
    pieces: ["", "#29adff", "#ffec27", "#a35bd9", "#00e436", "#ff004d", "#3b5dc9", "#ffa300", "#c2c3c7"],
    shine: "",
    hole: "rgba(0,0,0,0.4)",
    previewBg: "#14141f",
    glow: 0,
  },
};
