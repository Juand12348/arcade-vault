// Frogger desde cero. Sin globals de módulo mutables.
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import { FROGGER_SKINS } from "./skins";

export type FroggerCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void; // sin vidas o end()
};

export type FroggerEngine = {
  pause(): void;
  resume(): void;
  restart(): void; // reinicia puntuación, vidas y nivel
  end(): void; // fuerza el fin de partida (botón FIN)
  setSkin(skin: SkinId): void; // solo aspecto; no reinicia la partida
  destroy(): void; // quita listeners y cancela requestAnimationFrame
};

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
const HOP_MS = 120;
const START_COL = 7; // justo debajo de la boca central
const GOALS = [1, 4, 7, 10, 13]; // columna izquierda de cada boca (2 de ancho)

const KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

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

export function createFrogger(
  canvas: HTMLCanvasElement,
  callbacks: FroggerCallbacks,
): FroggerEngine {
  const ctx = canvas.getContext("2d")!;

  let pal = FROGGER_SKINS[DEFAULT_SKIN];

  let lanes: Lane[] = [];
  let frog: Frog;
  let goals: boolean[] = []; // true = boca ocupada
  let pending: Direction | null = null;
  let score = 0;
  let lives = 3;
  let level = 1;
  let bestRow = ROW_START; // fila más alta puntuada en la ronda
  let timeLeft = 0; // ms
  let over = false;
  let paused = false;
  let lastTime: number | null = null;
  let raf = 0;

  const roundMs = () => Math.max(8, 15 - (level - 1)) * 1000;
  const isRiver = (row: number) => row >= ROW_RIVER_TOP && row <= ROW_RIVER_BOT;

  // La posición de la rana para colisiones es su centro.
  const under = (lane: Lane) =>
    lane.entities.find((e) => {
      const x = frog.col + 0.5;
      return x >= e.col && x < e.col + e.width;
    });

  function resetFrog() {
    frog = {
      col: START_COL,
      row: ROW_START,
      animating: false,
      animT: 0,
      targetCol: START_COL,
      targetRow: ROW_START,
    };
    pending = null;
    timeLeft = roundMs();
  }

  function finish() {
    if (over) return;
    over = true;
    lives = 0;
    callbacks.onLives(0);
    callbacks.onGameOver(score);
  }

  function killFrog() {
    if (lives === 1) return finish();
    callbacks.onLives(--lives);
    resetFrog();
  }

  function addScore(points: number) {
    score += points;
    callbacks.onScore(score);
  }

  function scoreAdvance() {
    if (frog.row >= bestRow) return;
    bestRow = frog.row;
    addScore(10);
  }

  function completeRound() {
    addScore(200);
    callbacks.onLevel(++level);
    goals = GOALS.map(() => false);
    bestRow = ROW_START;
    lanes = buildLanes(level);
    resetFrog();
  }

  function reachGoal() {
    const x = frog.col + 0.5;
    const i = GOALS.findIndex((left) => x >= left && x < left + 2);
    if (i < 0 || goals[i]) return killFrog();
    goals[i] = true;
    scoreAdvance();
    addScore(50 + Math.floor(timeLeft / 1000) * 10);
    if (goals.every(Boolean)) completeRound();
    else resetFrog(); // cada rana sale con el temporizador completo
  }

  /** Muerte por carretera o agua en la celda actual. */
  function isDeadly() {
    const lane = lanes.find((l) => l.row === frog.row);
    if (!lane) return false;
    const entity = under(lane);
    if (!isRiver(frog.row)) return !!entity;
    const x = frog.col + 0.5;
    return !entity || !!entity.submerged || x < 0 || x > COLS;
  }

  function land() {
    frog.animating = false;
    frog.row = frog.targetRow;
    // En tierra se vuelve a la cuadrícula; en el río y las bocas se conserva el desfase.
    frog.col =
      isRiver(frog.row) || frog.row === ROW_GOALS
        ? frog.targetCol
        : Math.round(frog.targetCol);
    if (frog.row === ROW_GOALS) return reachGoal();
    if (isDeadly()) return killFrog();
    scoreAdvance();
  }

  function startHop(dir: Direction) {
    const dx = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    const dy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
    const col = dx ? Math.max(0, Math.min(COLS - 1, frog.col + dx)) : frog.col;
    const row = Math.max(ROW_GOALS, Math.min(ROW_START, frog.row + dy));
    if (col === frog.col && row === frog.row) return;
    frog.animating = true;
    frog.animT = 0;
    frog.targetCol = col;
    frog.targetRow = row;
  }

  function moveLanes(dt: number) {
    for (const lane of lanes) {
      const delta = (lane.speed * lane.dir * dt) / 16 / CELL;
      for (const e of lane.entities) {
        e.col += delta;
        if (lane.dir === 1 && e.col >= COLS) e.col -= COLS + e.width;
        if (lane.dir === -1 && e.col <= -e.width) e.col += COLS + e.width;
        if (e.phase !== undefined) {
          e.phase = (e.phase + dt) % (TURTLE_UP_MS + TURTLE_DOWN_MS);
          e.submerged = e.phase >= TURTLE_UP_MS;
        }
      }
      // El tronco o las tortugas arrastran a la rana posada.
      if (!frog.animating && frog.row === lane.row && isRiver(lane.row))
        frog.col += delta;
    }
  }

  function update(dt: number) {
    moveLanes(dt);
    timeLeft -= dt;
    if (timeLeft <= 0) return killFrog();

    if (!frog.animating && pending) {
      startHop(pending);
      pending = null;
    }
    if (frog.animating) {
      frog.animT += dt;
      if (frog.animT >= HOP_MS) land();
    } else if (isDeadly()) killFrog();
  }

  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = ctx.shadowColor = color;
    ctx.fillRect(x, y, w, h);
  }

  function circle(x: number, y: number, r: number, color: string) {
    if (pal.pixel) return rect(x - r, y - r, 2 * r, 2 * r, color);
    ctx.fillStyle = ctx.shadowColor = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // El brillo solo se enciende en los cuerpos; en los detalles ensuciaría.
  function glow(on: boolean) {
    ctx.shadowBlur = on ? pal.glow : 0;
  }

  /** (x, y) es el centro; stretch 0..1 extiende las patas. */
  function drawFrog(x: number, y: number, scale: number, stretch: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    glow(true);
    ctx.strokeStyle = ctx.shadowColor = pal.frog;
    ctx.lineWidth = 5;
    ctx.lineCap = pal.pixel ? "butt" : "round";
    ctx.beginPath();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        ctx.moveTo(sx * 9, sy * 6);
        ctx.lineTo(sx * (15 + stretch * 2), sy * (11 + stretch * 8));
      }
    }
    ctx.stroke();
    if (pal.pixel) rect(-12, -12, 24, 24, pal.frog);
    else {
      ctx.fillStyle = pal.frog;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    glow(false);
    for (const sx of [-1, 1]) {
      circle(sx * 7, -9, 5, pal.eye);
      circle(sx * 7, -10, 2.5, pal.pupil);
    }
    ctx.restore();
  }

  function drawEntity(e: Entity, y: number, dir: 1 | -1, index: number) {
    const x = e.col * CELL;
    const w = e.width * CELL;
    if (e.type === "log") {
      glow(true);
      rect(x, y + 5, w, 30, pal.log);
      glow(false);
      for (let i = 8; i < w - 16; i += 26) {
        rect(x + i, y + 12, 16, 3, pal.grain);
        rect(x + i + 9, y + 25, 16, 3, pal.grain);
      }
      circle(x + w - 7, y + 20, 6, pal.grain);
      return;
    }
    if (e.type === "turtle") {
      ctx.globalAlpha = e.submerged ? 0.3 : 1;
      ctx.strokeStyle = pal.turtle;
      ctx.lineWidth = 2;
      for (let i = 0; i < e.width; i++) {
        const cx = x + i * CELL + CELL / 2;
        if (e.submerged) {
          ctx.beginPath();
          if (pal.pixel) ctx.rect(cx - 14, y + 6, 28, 28);
          else ctx.arc(cx, y + 20, 15, 0, Math.PI * 2);
          ctx.stroke();
          continue;
        }
        glow(true);
        circle(cx + dir * 15, y + 20, 5, pal.turtle);
        circle(cx, y + 20, 15, pal.turtle);
        glow(false);
        circle(cx, y + 20, 6, pal.shell);
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          circle(
            cx + 10 * Math.cos(a),
            y + 20 + 10 * Math.sin(a),
            2.5,
            pal.shell,
          );
        }
      }
      ctx.globalAlpha = 1;
      return;
    }
    const color =
      e.type === "truck" ? pal.truck : pal.cars[index % pal.cars.length];
    glow(true);
    rect(x + 2, y + 8, w - 4, 24, color);
    glow(false);
    const front = dir === 1 ? x + w - 16 : x + 2;
    if (e.type === "truck") {
      rect(front, y + 8, 14, 24, pal.cab);
      rect(dir === 1 ? front - 3 : front + 14, y + 8, 3, 24, pal.road);
    } else rect(front + (dir === 1 ? 0 : 6), y + 12, 8, 16, pal.pupil);
    for (const wx of [x + 10, x + w - 10]) {
      circle(wx, y + 8, 4, pal.wheel);
      circle(wx, y + 32, 4, pal.wheel);
    }
  }

  function draw() {
    rect(0, 0, CANVAS_W, CANVAS_H, pal.road);
    rect(
      0,
      ROW_RIVER_TOP * CELL,
      CANVAS_W,
      (ROW_RIVER_BOT - ROW_RIVER_TOP + 1) * CELL,
      pal.river,
    );
    for (let row = ROW_RIVER_TOP; row <= ROW_RIVER_BOT; row++)
      for (let x = (row % 2) * 32; x < CANVAS_W; x += 64)
        rect(x, row * CELL + 36, 18, 2, pal.ripple);
    for (let row = ROW_ROAD_TOP + 1; row <= ROW_ROAD_BOT; row++)
      for (let x = 8; x < CANVAS_W; x += 40)
        rect(x, row * CELL - 1, 20, 2, pal.laneLine);
    rect(0, ROW_SAFE_MID * CELL, CANVAS_W, CELL, pal.safe);
    rect(0, ROW_START * CELL, CANVAS_W, CELL, pal.safe);

    // Fila de metas: barra de tiempo (0-4), HUD (4-22) y bocas (22-40).
    rect(0, 0, CANVAS_W, CELL, pal.bank);
    rect(0, 0, CANVAS_W, 22, pal.mouth);
    GOALS.forEach((left, i) => {
      rect(left * CELL, 22, 2 * CELL, 18, pal.mouth);
      glow(true);
      ctx.strokeStyle = ctx.shadowColor = pal.gold;
      ctx.lineWidth = 2;
      ctx.strokeRect(left * CELL + 1, 23, 2 * CELL - 2, 16);
      glow(false);
      if (goals[i]) drawFrog((left + 1) * CELL, 32, 0.55, 0);
    });

    for (const lane of lanes)
      lane.entities.forEach((e, i) =>
        drawEntity(e, lane.row * CELL, lane.dir, i),
      );

    const ratio = Math.max(0, timeLeft / roundMs());
    rect(
      0,
      0,
      CANVAS_W * ratio,
      4,
      ratio > 0.5 ? pal.timeOk : ratio > 0.25 ? pal.timeMid : pal.timeLow,
    );
    ctx.fillStyle = pal.text;
    ctx.font = "bold 16px monospace";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(`${score}`, 8, 13);
    ctx.textAlign = "center";
    ctx.fillText(`NIVEL ${level}`, CANVAS_W / 2, 13);
    for (let i = 0; i < lives; i++)
      circle(CANVAS_W - 14 - i * 18, 13, 6, pal.frog);

    if (over) return;
    const t = frog.animating ? Math.min(1, frog.animT / HOP_MS) : 0;
    const col = frog.col + (frog.targetCol - frog.col) * t;
    const row = frog.row + (frog.targetRow - frog.row) * t;
    drawFrog(
      (col + 0.5) * CELL,
      (row + 0.5) * CELL,
      1,
      frog.animating ? Math.sin(t * Math.PI) : 0,
    );
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const dir = KEYS[e.code];
    if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLElement && e.target.closest("input, textarea"))
      return;
    e.preventDefault();
    // Una pulsación, un salto: la autorrepetición de la tecla no cuenta.
    if (!e.repeat && !paused && !over) pending = dir;
  };
  window.addEventListener("keydown", onKeyDown);

  function initGame() {
    score = 0;
    lives = 3;
    level = 1;
    over = false;
    bestRow = ROW_START;
    goals = GOALS.map(() => false);
    lanes = buildLanes(level);
    lastTime = null;
    resetFrog();
    callbacks.onScore(score);
    callbacks.onLives(lives);
    callbacks.onLevel(level);
    draw();
  }

  function loop(ts: number) {
    if (paused) return;
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, 50);
    lastTime = ts;
    if (!over) update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  initGame();
  raf = requestAnimationFrame(loop);

  return {
    pause() {
      if (paused) return;
      paused = true;
      cancelAnimationFrame(raf);
    },
    resume() {
      if (!paused) return;
      paused = false;
      lastTime = null; // el primer dt tras reanudar es 0
      raf = requestAnimationFrame(loop);
    },
    restart: initGame,
    end: finish,
    setSkin(skin) {
      pal = FROGGER_SKINS[skin];
      draw(); // también en pausa o terminada
    },
    destroy() {
      cancelAnimationFrame(raf);
      paused = true;
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}
