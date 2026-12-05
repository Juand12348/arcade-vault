// Snake clásico. Sin globals de módulo: todo el estado vive en la clausura de createSnake.
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import { SNAKE_SKINS } from "./skins";
import { FRUITS, FRUIT_H, FRUIT_SHEET, FRUIT_Y } from "./sprites";

export type SnakeCallbacks = {
  onScore: (score: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void; // choque, tablero lleno o end()
};

export type SnakeEngine = {
  pause(): void;
  resume(): void;
  restart(): void; // reinicia puntuación, nivel y velocidad
  end(): void; // fuerza el fin de partida (botón FIN)
  setSkin(skin: SkinId): void; // solo aspecto; no reinicia la partida
  destroy(): void; // quita listeners y cancela requestAnimationFrame
};

const W = 800;
const H = 600;
const CELL = 40;
const COLS = W / CELL;
const ROWS = H / CELL;
const FRUIT_SIZE = 36; // lado de la caja donde se encaja el sprite
// Fruta de la skin retro: cada "#" es un bloque de 4 px.
const PIXEL_FRUIT = [
  "....##..",
  "...#....",
  ".##.##..",
  "########",
  "########",
  "########",
  ".######.",
  "..#..#..",
];

type Point = { x: number; y: number };

const UP: Point = { x: 0, y: -1 };
const DOWN: Point = { x: 0, y: 1 };
const LEFT: Point = { x: -1, y: 0 };
const RIGHT: Point = { x: 1, y: 0 };

const KEYS: Record<string, Point> = {
  arrowup: UP,
  arrowdown: DOWN,
  arrowleft: LEFT,
  arrowright: RIGHT,
  w: UP,
  s: DOWN,
  a: LEFT,
  d: RIGHT,
};

export function createSnake(
  canvas: HTMLCanvasElement,
  callbacks: SnakeCallbacks,
): SnakeEngine {
  const ctx = canvas.getContext("2d")!;
  let pal = SNAKE_SKINS[DEFAULT_SKIN];

  let snake: Point[] = []; // la cabeza es snake[0]
  let dir = RIGHT;
  let turns: Point[] = [];
  let fruit: Point & { sprite: number } = { x: 0, y: 0, sprite: 0 };
  let score = 0;
  let eaten = 0;
  let level = 1;
  let over = false;
  let paused = false;
  let elapsed = 0; // ms acumulados desde el último paso
  let lastTime: number | null = null;
  let raf = 0;

  const stepMs = () => Math.max(60, 150 - (level - 1) * 10);
  const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

  /** Devuelve false si el tablero está lleno. */
  function placeFruit() {
    const free: Point[] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++)
        if (!snake.some((p) => p.x === x && p.y === y)) free.push({ x, y });
    if (!free.length) return false;
    fruit = {
      ...free[Math.floor(Math.random() * free.length)],
      sprite: Math.floor(Math.random() * FRUITS.length),
    };
    return true;
  }

  function finish() {
    if (over) return;
    over = true;
    callbacks.onGameOver(score);
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const turn = KEYS[e.key.toLowerCase()];
    if (!turn || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLElement && e.target.closest("input, textarea"))
      return;
    e.preventDefault();
    if (paused || over) return;
    // Se compara con el último giro encolado para no invertir la serpiente.
    const last = turns[turns.length - 1] ?? dir;
    const sameAxis = (turn.x === 0) === (last.x === 0);
    if (!sameAxis && turns.length < 2) turns.push(turn);
  };
  window.addEventListener("keydown", onKeyDown);

  function step() {
    dir = turns.shift() ?? dir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    const eats = same(head, fruit);
    // La cola se aparta en este paso salvo que se esté comiendo.
    const body = eats ? snake : snake.slice(0, -1);
    if (
      head.x < 0 ||
      head.x >= COLS ||
      head.y < 0 ||
      head.y >= ROWS ||
      body.some((p) => same(p, head))
    )
      return finish();

    snake = [head, ...body];
    if (!eats) return;
    eaten++;
    score += 10;
    callbacks.onScore(score);
    if (eaten % 5 === 0) callbacks.onLevel(++level);
    if (!placeFruit()) finish();
  }

  const sheet = new Image();

  function draw() {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    snake.forEach((p, i) => {
      const color = i === 0 ? pal.head : pal.body;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = pal.glow;
      ctx.globalAlpha = i === 0 ? 1 : pal.bodyAlpha;
      ctx.fillRect(p.x * CELL + 2, p.y * CELL + 2, CELL - 4, CELL - 4);
      if (pal.pixel) {
        ctx.fillStyle = pal.bg;
        ctx.fillRect(p.x * CELL + 16, p.y * CELL + 16, 8, 8);
      }
    });
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    // Con el tablero lleno no queda fruta que dibujar.
    if (snake.length === COLS * ROWS) return;
    const cx = fruit.x * CELL + CELL / 2;
    const cy = fruit.y * CELL + CELL / 2;
    if (pal.pixel) {
      ctx.fillStyle = pal.fruit;
      PIXEL_FRUIT.forEach((row, r) => {
        for (let c = 0; c < row.length; c++)
          if (row[c] === "#")
            ctx.fillRect(cx - 16 + c * 4, cy - 16 + r * 4, 4, 4);
      });
      return;
    }
    if (!sheet.complete || !sheet.naturalWidth) {
      ctx.fillStyle = pal.fruit;
      ctx.fillRect(cx - 12, cy - 12, 24, 24);
      return;
    }
    const [sx, sw] = FRUITS[fruit.sprite];
    const scale = FRUIT_SIZE / Math.max(sw, FRUIT_H);
    const dw = sw * scale;
    const dh = FRUIT_H * scale;
    // El halo no depende de ctx.filter, que no todos los navegadores soportan.
    ctx.filter = pal.fruitFilter;
    ctx.shadowColor = pal.fruit;
    ctx.shadowBlur = pal.glow;
    ctx.drawImage(
      sheet,
      sx,
      FRUIT_Y,
      sw,
      FRUIT_H,
      cx - dw / 2,
      cy - dh / 2,
      dw,
      dh,
    );
    ctx.filter = "none";
    ctx.shadowBlur = 0;
  }

  function initGame() {
    const x = COLS / 2;
    const y = Math.floor(ROWS / 2);
    snake = [0, 1, 2].map((i) => ({ x: x - i, y }));
    dir = RIGHT;
    turns = [];
    score = 0;
    eaten = 0;
    level = 1;
    over = false;
    elapsed = 0;
    lastTime = null;
    placeFruit();
    callbacks.onScore(score);
    callbacks.onLevel(level);
    draw();
  }

  function loop(ts: number) {
    if (paused) return;
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, 50);
    lastTime = ts;
    if (!over) {
      elapsed += dt;
      if (elapsed >= stepMs()) {
        elapsed -= stepMs();
        step();
      }
    }
    draw();
    raf = requestAnimationFrame(loop);
  }

  initGame();
  sheet.onerror = () =>
    console.error("No se pudo cargar la hoja de frutas de Snake");
  sheet.src = FRUIT_SHEET;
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
      pal = SNAKE_SKINS[skin];
      draw();
    },
    destroy() {
      cancelAnimationFrame(raf);
      paused = true;
      sheet.onerror = null;
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}
