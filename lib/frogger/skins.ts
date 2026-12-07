import type { SkinId } from "@/lib/skins";

export type FroggerPalette = {
  road: string;
  laneLine: string;
  river: string;
  ripple: string;
  safe: string;
  bank: string;
  mouth: string;
  gold: string;
  cars: string[];
  truck: string;
  cab: string;
  wheel: string;
  log: string;
  grain: string;
  turtle: string;
  shell: string;
  frog: string;
  eye: string;
  pupil: string;
  text: string;
  timeOk: string;
  timeMid: string;
  timeLow: string;
  glow: number; // shadowBlur; 0 = sin brillo
  pixel: boolean; // formas cuadradas en lugar de círculos
};

export const FROGGER_SKINS: Record<SkinId, FroggerPalette> = {
  clasico: {
    road: "#0a0a0f",
    laneLine: "#4a4f70",
    river: "#08235c",
    ripple: "#12408c",
    safe: "#0d3b24",
    bank: "#3fae5a",
    mouth: "#06251a",
    gold: "#ffcf3a",
    cars: ["#ff3b4e", "#f5ff00", "#00c2ff"],
    truck: "#8a8fb5",
    cab: "#ff006e",
    wheel: "#e6e9ff",
    log: "#8a5a2b",
    grain: "#5c3a19",
    turtle: "#1f9e6a",
    shell: "#0b5c3d",
    frog: "#00ff88",
    eye: "#ffffff",
    pupil: "#0a0a0f",
    text: "#ffffff",
    timeOk: "#00ff88",
    timeMid: "#f5ff00",
    timeLow: "#ff006e",
    glow: 0,
    pixel: false,
  },
  neon: {
    road: "#05030d",
    laneLine: "#4b2a8a",
    river: "#04143d",
    ripple: "#0b3a8f",
    safe: "#1c0638",
    bank: "#7a1fff",
    mouth: "#05030d",
    gold: "#f5ff00",
    cars: ["#ff006e", "#f5ff00", "#00f5ff"],
    truck: "#b14bff",
    cab: "#ff7a00",
    wheel: "#ffffff",
    log: "#ff7a00",
    grain: "#7a2e00",
    turtle: "#ff2bd6",
    shell: "#5c0a4d",
    frog: "#39ff14",
    eye: "#ffffff",
    pupil: "#05030d",
    text: "#ffffff",
    timeOk: "#39ff14",
    timeMid: "#f5ff00",
    timeLow: "#ff006e",
    glow: 14,
    pixel: false,
  },
  retro: {
    road: "#000000",
    laneLine: "#5f574f",
    river: "#1d2b53",
    ripple: "#29adff",
    safe: "#7e2553",
    bank: "#008751",
    mouth: "#000000",
    gold: "#ffec27",
    cars: ["#ff004d", "#ffec27", "#29adff"],
    truck: "#c2c3c7",
    cab: "#ffa300",
    wheel: "#fff1e8",
    log: "#ab5236",
    grain: "#5f574f",
    turtle: "#008751",
    shell: "#000000",
    frog: "#00e436",
    eye: "#fff1e8",
    pupil: "#000000",
    text: "#fff1e8",
    timeOk: "#00e436",
    timeMid: "#ffec27",
    timeLow: "#ff004d",
    glow: 0,
    pixel: true,
  },
};
