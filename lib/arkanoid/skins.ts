import type { SkinId } from "@/lib/skins";
import type { BlockColor } from "./levels";

export type ArkanoidPalette = {
  sprites: boolean; // true = spritesheet original; los colores de abajo no se usan
  bg: string;
  blocks: Record<BlockColor, string>;
  paddle: string;
  paddleEnd: string;
  ball: string;
  glow: number; // shadowBlur; 0 = sin brillo
  pixel: boolean; // bola cuadrada y bisel plano en los bloques
};

const NEON = {
  red: "#ff2d55",
  yellow: "#f5ff00",
  cyan: "#00f5ff",
  magenta: "#b967ff",
  hotpink: "#ff4fd8",
  green: "#00ff88",
  gray: "#8a8fb5",
};

export const ARKANOID_SKINS: Record<SkinId, ArkanoidPalette> = {
  clasico: {
    sprites: true,
    bg: "#000",
    blocks: NEON,
    paddle: "",
    paddleEnd: "",
    ball: "",
    glow: 0,
    pixel: false,
  },
  neon: {
    sprites: false,
    bg: "#07040f",
    blocks: NEON,
    paddle: "#e6e9ff",
    paddleEnd: "#ff006e",
    ball: "#ffffff",
    glow: 12,
    pixel: false,
  },
  retro: {
    sprites: false,
    bg: "#000000",
    blocks: {
      red: "#ff004d",
      yellow: "#ffec27",
      cyan: "#29adff",
      magenta: "#83769c",
      hotpink: "#ff77a8",
      green: "#00e436",
      gray: "#5f574f",
    },
    paddle: "#c2c3c7",
    paddleEnd: "#ff004d",
    ball: "#fff1e8",
    glow: 0,
    pixel: true,
  },
};
