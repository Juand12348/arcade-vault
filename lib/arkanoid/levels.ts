// Portado de references/started-games/04-arkanoid/levels.js
export type BlockColor =
  | "red"
  | "yellow"
  | "cyan"
  | "magenta"
  | "hotpink"
  | "green"
  | "gray";

export type Level = {
  speed: number;
  blocks: { col: number; row: number; color: BlockColor }[];
};

// Una celda por (fila, columna) de la rejilla 6×10; null = hueco.
function grid(colorAt: (row: number, col: number) => BlockColor | null): Level["blocks"] {
  const blocks: Level["blocks"] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 10; col++) {
      const color = colorAt(row, col);
      if (color) blocks.push({ col, row, color });
    }
  return blocks;
}

const rowColors1: BlockColor[] = ["red", "yellow", "cyan", "magenta", "hotpink", "green"];
const rowColors2: BlockColor[] = ["gray", "cyan", "hotpink", "yellow", "magenta", "green"];
const rowColors4: BlockColor[] = ["cyan", "magenta", "green", "yellow", "hotpink", "red"];
const pyStart = [4, 3, 2, 1, 0, 0];
const pyEnd = [5, 6, 7, 8, 9, 9];
const gaps4 = [
  [2, 5, 8],
  [0, 4, 7, 9],
  [1, 3, 6],
  [2, 5, 8, 9],
  [0, 4, 7],
  [1, 3, 6, 9],
];

export const LEVELS: Level[] = [
  { speed: 1, blocks: grid((row) => rowColors1[row]) },
  {
    speed: 1.1,
    blocks: grid((row, col) => (col >= pyStart[row] && col <= pyEnd[row] ? rowColors2[row] : null)),
  },
  {
    speed: 1.21,
    blocks: grid((row, col) => ((col + row) % 2 === 0 ? (row < 3 ? "yellow" : "magenta") : null)),
  },
  {
    speed: 1.33,
    blocks: grid((row, col) => (gaps4[row].includes(col) ? null : rowColors4[row])),
  },
  {
    speed: 1.46,
    blocks: grid((row, col) => {
      const isFrame = col === 0 || col === 9 || row === 0 || row === 5;
      const isCross = col === 4 || row === 2;
      if (!isFrame && !isCross) return null;
      return isCross && !isFrame ? "hotpink" : "cyan";
    }),
  },
];
