import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import { TETRIS_SKINS } from "./skins";

// Motor de Tetris portado de references/started-games/03-tetris/game.js.
// Sin globals de módulo: todo el estado vive en la clausura de createTetris.

export type TetrisCallbacks = {
  onScore: (score: number) => void;
  onLevel: (level: number) => void;
  onLines: (lines: number) => void;
  onGameOver: (finalScore: number) => void; // al no caber una pieza o al llamar a end()
};

export type TetrisEngine = {
  pause(): void;
  resume(): void;
  restart(): void; // reinicia tablero, puntuación, nivel y líneas
  end(): void; // fuerza el fin de partida (botón FIN)
  setSkin(skin: SkinId): void; // solo aspecto; no reinicia la partida
  destroy(): void; // quita listeners y cancela requestAnimationFrame
};

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const PREVIEW_BLOCK = 15;

const PIECES: number[][][] = [
  [],
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
  [
    [8, 8, 8],
    [8, 0, 8],
    [8, 8, 8],
  ], // N (tuerca)
];

const LINE_SCORES = [0, 100, 300, 500, 800];
const GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"];

type Piece = { shape: number[][]; x: number; y: number };

function randomPiece(): Piece {
  const type = Math.floor(Math.random() * 8) + 1;
  const shape = PIECES[type].map((row) => [...row]);
  const x = Math.floor(COLS / 2) - Math.floor(shape[0].length / 2);
  return { shape, x, y: 0 };
}

// Rotación horaria: transponer e invertir filas.
const rotateCW = (shape: number[][]) =>
  shape[0].map((_, c) => shape.map((row) => row[c]).reverse());

export function createTetris(
  canvas: HTMLCanvasElement,
  callbacks: TetrisCallbacks,
): TetrisEngine {
  const ctx = canvas.getContext("2d")!;
  let pal = TETRIS_SKINS[DEFAULT_SKIN];

  let board: number[][] = [];
  let current: Piece;
  let next: Piece;
  let score = 0;
  let lines = 0;
  let level = 1;
  let over = false;
  let dropAccum = 0; // ms
  let dropInterval = 1000;
  let paused = false;
  let lastTime: number | null = null;
  let raf = 0;

  function collide(shape: number[][], ox: number, oy: number) {
    return shape.some((row, r) =>
      row.some((v, c) => {
        if (!v) return false;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        return ny >= 0 && board[ny][nx] !== 0;
      }),
    );
  }

  function move(dx: number) {
    if (!collide(current.shape, current.x + dx, current.y)) current.x += dx;
  }

  function tryRotate() {
    const rotated = rotateCW(current.shape);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collide(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        return;
      }
    }
  }

  function addScore(points: number) {
    if (!points) return;
    score += points;
    callbacks.onScore(score);
  }

  function finish() {
    if (over) return;
    over = true;
    callbacks.onGameOver(score);
  }

  function clearLines() {
    const rest = board.filter((row) => row.some((v) => v === 0));
    const cleared = ROWS - rest.length;
    if (!cleared) return;
    const empty = Array.from({ length: cleared }, () =>
      new Array(COLS).fill(0),
    );
    board = [...empty, ...rest];
    addScore(LINE_SCORES[cleared] * level); // con el nivel previo a estas líneas
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    callbacks.onLines(lines);
    callbacks.onLevel(level);
  }

  function lockPiece() {
    current.shape.forEach((row, r) =>
      row.forEach((v, c) => {
        if (v) board[current.y + r][current.x + c] = v;
      }),
    );
    clearLines();
    current = next;
    next = randomPiece();
    if (collide(current.shape, current.x, current.y)) finish();
  }

  function ghostY() {
    let y = current.y;
    while (!collide(current.shape, current.x, y + 1)) y++;
    return y;
  }

  function softDrop() {
    if (collide(current.shape, current.x, current.y + 1)) return lockPiece();
    current.y++;
    addScore(1);
  }

  function hardDrop() {
    const y = ghostY();
    addScore((y - current.y) * 2);
    current.y = y;
    lockPiece();
  }

  // Evita scroll y que Espacio active un botón enfocado, salvo al escribir en un campo (modal).
  const swallow = (e: KeyboardEvent) => {
    if (!GAME_KEYS.includes(e.code)) return false;
    if (e.target instanceof HTMLElement && e.target.closest("input, textarea"))
      return false;
    e.preventDefault();
    return true;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const swallowed = swallow(e);
    // KeyX no hace scroll, así que no pasa por swallow; escribir una X en el modal es inocuo
    // porque con la partida terminada no se procesa ninguna tecla.
    if (paused || over || (!swallowed && e.code !== "KeyX")) return;
    if (e.code === "ArrowLeft") move(-1);
    else if (e.code === "ArrowRight") move(1);
    else if (e.code === "ArrowDown") softDrop();
    else if (e.code === "Space") hardDrop();
    else tryRotate(); // ArrowUp o KeyX
    if (!over) draw();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    swallow(e); // Firefox activa el botón en keyup
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  function drawShape(
    shape: number[][],
    px: number,
    py: number,
    size: number,
    alpha = 1,
  ) {
    ctx.globalAlpha = alpha;
    shape.forEach((row, r) =>
      row.forEach((v, c) => {
        if (!v) return;
        const x = px + c * size + 1;
        const y = py + r * size + 1;
        ctx.fillStyle = pal.pieces[v];
        ctx.shadowColor = pal.pieces[v];
        ctx.shadowBlur = pal.glow;
        ctx.fillRect(x, y, size - 2, size - 2);
        ctx.shadowBlur = 0;
        if (pal.shine) {
          ctx.fillStyle = pal.shine;
          ctx.fillRect(x, y, size - 2, Math.min(4, size / 4));
        }
        if (pal.hole) {
          const inset = Math.floor(size / 4);
          ctx.fillStyle = pal.hole;
          ctx.fillRect(
            x + inset - 1,
            y + inset - 1,
            size - inset * 2,
            size - inset * 2,
          );
        }
      }),
    );
    ctx.globalAlpha = 1;
  }

  function draw() {
    const w = COLS * BLOCK;
    const h = ROWS * BLOCK;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(c * BLOCK, 0);
      ctx.lineTo(c * BLOCK, h);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(0, r * BLOCK);
      ctx.lineTo(w, r * BLOCK);
    }
    ctx.stroke();

    drawShape(board, 0, 0, BLOCK);
    // Tras un fin natural la pieza nueva se solapa con el tablero: no se pinta.
    if (!over || !collide(current.shape, current.x, current.y)) {
      const x = current.x * BLOCK;
      drawShape(current.shape, x, ghostY() * BLOCK, BLOCK, 0.2);
      drawShape(current.shape, x, current.y * BLOCK, BLOCK);
    }

    // Siguiente pieza: recuadro 4×4 semitransparente en la esquina superior derecha.
    const box = PREVIEW_BLOCK * 4;
    const bx = w - box - 4;
    ctx.fillStyle = pal.previewBg;
    ctx.fillRect(bx, 4, box, box);
    const off = (n: number) => Math.floor((4 - n) / 2) * PREVIEW_BLOCK;
    drawShape(
      next.shape,
      bx + off(next.shape[0].length),
      4 + off(next.shape.length),
      PREVIEW_BLOCK,
      0.85,
    );
  }

  function initGame() {
    board = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
    current = randomPiece();
    next = randomPiece();
    score = 0;
    lines = 0;
    level = 1;
    over = false;
    dropAccum = 0;
    dropInterval = 1000;
    lastTime = null;
    callbacks.onScore(score);
    callbacks.onLines(lines);
    callbacks.onLevel(level);
    draw();
  }

  function loop(ts: number) {
    if (paused) return;
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, 50);
    lastTime = ts;
    if (!over) {
      dropAccum += dt;
      if (dropAccum >= dropInterval) {
        dropAccum = 0;
        if (collide(current.shape, current.x, current.y + 1)) lockPiece();
        else current.y++;
      }
      if (!over) draw();
    }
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
      pal = TETRIS_SKINS[skin];
      draw();
    },
    destroy() {
      cancelAnimationFrame(raf);
      paused = true;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
