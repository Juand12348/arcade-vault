// Frogger desde cero. Sin globals de módulo mutables.
const COLS = 16;
const ROWS = 14;
const CELL = 40; // px
const CANVAS_W = COLS * CELL; // 640
const CANVAS_H = ROWS * CELL; // 560
// Zonas (índice de fila, 0 = arriba)
const ROW_GOALS = 0;
const ROW_RIVER_TOP = 1;
const ROW_RIVER_BOT = 6;
const ROW_SAFE_MID = 7;
const ROW_ROAD_TOP = 8;
const ROW_ROAD_BOT = 12;
const ROW_START = 13;

const TURTLE_UP_MS = 3000;
const TURTLE_DOWN_MS = 1500;

type Direction = "up" | "down" | "left" | "right";
type Entity = {
  col: number; // borde izquierdo, en celdas (fraccionario)
  width: number; // celdas
  type: "car" | "truck" | "log" | "turtle";
  submerged?: boolean;
  phase?: number; // ms dentro del ciclo de inmersión (solo tortugas)
};
type Lane = {
  row: number;
  speed: number; // px por frame a 60 fps
  dir: 1 | -1;
  entities: Entity[];
};
type Frog = {
  col: number;
  row: number;
  animating: boolean;
  animT: number;
  targetCol: number;
  targetRow: number;
};

// [fila, tipo, ancho, cantidad, velocidad base, sentido]
const LAYOUT: [number, Entity["type"], number, number, number, 1 | -1][] = [
  [1, "log", 3, 3, 1.4, 1],
  [2, "turtle", 2, 4, 1.2, -1],
  [3, "log", 4, 2, 2, 1],
  [4, "log", 2, 4, 1, -1],
  [5, "turtle", 3, 3, 1.5, 1],
  [6, "log", 3, 3, 1.1, -1],
  [8, "truck", 3, 2, 2, -1],
  [9, "car", 1, 3, 4, 1],
  [10, "truck", 2, 3, 1.5, -1],
  [11, "car", 1, 3, 2.5, 1],
  [12, "car", 1, 4, 1.5, -1],
];

// Un solo ancho por carril: todas las entidades dan la vuelta con el mismo
// periodo (COLS + ancho), así los huecos no cambian y nunca se solapan.
export function buildLanes(level: number): Lane[] {
  const boost = 1.15 ** (level - 1);
  return LAYOUT.map(([row, type, width, count, speed, dir]) => ({
    row,
    speed: speed * boost,
    dir,
    entities: Array.from({ length: count }, (_, i) => {
      const entity: Entity = {
        col: (i * (COLS + width)) / count - width,
        width,
        type,
      };
      if (type === "turtle") {
        // Cada grupo empieza en un punto distinto del ciclo.
        entity.phase = (i * TURTLE_DOWN_MS) % (TURTLE_UP_MS + TURTLE_DOWN_MS);
        entity.submerged = entity.phase >= TURTLE_UP_MS;
      }
      return entity;
    }),
  }));
}
