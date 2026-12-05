import type { SkinId } from "@/lib/skins";

export type SnakePalette = {
  bg: string;
  head: string;
  body: string;
  bodyAlpha: number;
  fruit: string; // bloque si no hay sprite y fruta pixelada en retro
  fruitFilter: string; // ctx.filter sobre el sprite
  glow: number; // shadowBlur; 0 = sin brillo
  pixel: boolean; // segmentos con cuadro interior y fruta dibujada a bloques
};

export const SNAKE_SKINS: Record<SkinId, SnakePalette> = {
  clasico: {
    bg: "#07090f",
    head: "#39ff14",
    body: "#39ff14",
    bodyAlpha: 0.75,
    fruit: "#ff2d55",
    fruitFilter: "none",
    glow: 0,
    pixel: false,
  },
  neon: {
    bg: "#07040f",
    head: "#f5ff00",
    body: "#00f5ff",
    bodyAlpha: 1,
    fruit: "#ff006e",
    fruitFilter: "saturate(1.8) brightness(1.15)",
    glow: 14,
    pixel: false,
  },
  retro: {
    bg: "#0f380f",
    head: "#e0f8a0",
    body: "#8bac0f",
    bodyAlpha: 1,
    fruit: "#ffb000",
    fruitFilter: "none",
    glow: 0,
    pixel: true,
  },
};
