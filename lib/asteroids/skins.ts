import type { SkinId } from "@/lib/skins";

export type AsteroidsPalette = {
  bg: string;
  ship: string;
  asteroid: string;
  bullet: string;
  particle: string;
  powerUp: string;
  flame: string;
  glow: number; // shadowBlur; 0 = sin brillo
  pixel: number; // lado del bloque en px; 0 = trazo vectorial
};

export const ASTEROIDS_SKINS: Record<SkinId, AsteroidsPalette> = {
  clasico: {
    bg: "#000",
    ship: "#fff",
    asteroid: "#fff",
    bullet: "#fff",
    particle: "#fff",
    powerUp: "#0ff",
    flame: "rgba(255, 130, 0, 0.85)",
    glow: 0,
    pixel: 0,
  },
  neon: {
    bg: "#07040f",
    ship: "#00f5ff",
    asteroid: "#ff006e",
    bullet: "#f5ff00",
    particle: "#b967ff",
    powerUp: "#00ff88",
    flame: "#ff8a00",
    glow: 12,
    pixel: 0,
  },
  retro: {
    bg: "#0b1a0b",
    ship: "#d8ff9c",
    asteroid: "#4fbf4f",
    bullet: "#ffffff",
    particle: "#2f8f3f",
    powerUp: "#ffb000",
    flame: "#ff7a00",
    glow: 0,
    pixel: 3,
  },
};
