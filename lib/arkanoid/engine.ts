import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import { ARKANOID_SKINS } from "./skins";

// Motor de Arkanoid portado de references/started-games/04-arkanoid/game.js.
// Sin globals de módulo: todo el estado vive en la clausura de createArkanoid.
import { LEVELS, type BlockColor } from "./levels";

export type ArkanoidCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void; // sin vidas, al superar el nivel 5 o con end()
};

export type ArkanoidEngine = {
  pause(): void;
  resume(): void;
  restart(): void; // reinicia puntuación, vidas y nivel
  end(): void; // fuerza el fin de partida (botón FIN)
  setSkin(skin: SkinId): void; // solo aspecto; no reinicia la partida
  destroy(): void; // quita listeners y cancela requestAnimationFrame
};

const W = 800;
const H = 600;
const PADDLE_SPEED = 400;
const BLOCK_W = 64;
const BLOCK_H = 24;
const BLOCKS_ORIGIN_X = (W - 10 * BLOCK_W) / 2;
const BLOCKS_ORIGIN_Y = 80;
const BASE_BALL_VX = 200;
const BASE_BALL_VY = -300;
const EXPLOSION_MS = 150;

// Recortes del spritesheet: [sx, sy, sw, sh].
const PADDLE_SPRITE = [32, 112, 162, 14] as const;
const BALL_SPRITE = [32, 32, 16, 16] as const;
// Fila (sy) de cada color: bloque en sx 32, explosión en sx 256 + 32·frame.
const BLOCK_SY: Record<BlockColor, number> = {
  red: 176,
  cyan: 192,
  green: 208,
  magenta: 224,
  yellow: 240,
  hotpink: 256,
  gray: 288,
};

type Block = { x: number; y: number; color: BlockColor };
type Explosion = Block & { elapsed: number };

export function createArkanoid(
  canvas: HTMLCanvasElement,
  callbacks: ArkanoidCallbacks,
): ArkanoidEngine {
  const ctx = canvas.getContext("2d")!;
  let pal = ARKANOID_SKINS[DEFAULT_SKIN];
  const paddle = { x: 0, y: 560, w: 81, h: 14 };
  const ball = { x: 0, y: 0, w: 16, h: 16, vx: 0, vy: 0 };
  const keys = { ArrowLeft: false, ArrowRight: false };

  let blocks: Block[] = []; // solo los que siguen vivos
  let explosions: Explosion[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let over = false;
  let paused = false;
  let loaded = false;
  let lastTime: number | null = null;
  let raf = 0;

  const clampPaddle = (x: number) => Math.max(0, Math.min(W - paddle.w, x));

  function resetBall() {
    const { speed } = LEVELS[level - 1];
    ball.x = paddle.x + (paddle.w - ball.w) / 2;
    ball.y = paddle.y - ball.h;
    ball.vx = BASE_BALL_VX * speed;
    ball.vy = BASE_BALL_VY * speed;
  }

  function loadLevel(n: number) {
    level = n;
    blocks = LEVELS[n - 1].blocks.map((b) => ({
      x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
      y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
      color: b.color,
    }));
    explosions = [];
    resetBall();
    callbacks.onLevel(level);
  }

  function finish() {
    if (over) return;
    over = true;
    callbacks.onGameOver(score);
  }

  const isTyping = (e: KeyboardEvent) =>
    e.target instanceof HTMLElement && !!e.target.closest("input, textarea");

  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || isTyping(e))
      return;
    e.preventDefault();
    keys[e.key] = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") keys[e.key] = false;
  };
  const onPointerMove = (e: PointerEvent) => {
    if (paused || over) return;
    const rect = canvas.getBoundingClientRect();
    const pointerX = (e.clientX - rect.left) * (W / rect.width);
    paddle.x = clampPaddle(pointerX - paddle.w / 2);
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointermove", onPointerMove);

  function update(dt: number) {
    // Las explosiones terminan su animación aunque la partida haya acabado.
    for (const exp of explosions) exp.elapsed += dt * 1000;
    explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_MS);
    if (over) return;

    const dir = Number(keys.ArrowRight) - Number(keys.ArrowLeft);
    paddle.x = clampPaddle(paddle.x + dir * PADDLE_SPEED * dt);

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Paredes izquierda, derecha y techo
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x + ball.w >= W) {
      ball.x = W - ball.w;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
    }

    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      ball.y + ball.h >= paddle.y &&
      ball.y + ball.h <= paddle.y + paddle.h + 8
    ) {
      ball.y = paddle.y - ball.h;
      ball.vy = -Math.abs(ball.vy);
    }

    // Un bloque por frame
    const hit = blocks.findIndex(
      (b) =>
        ball.x < b.x + BLOCK_W &&
        ball.x + ball.w > b.x &&
        ball.y < b.y + BLOCK_H &&
        ball.y + ball.h > b.y,
    );
    if (hit !== -1) {
      const [block] = blocks.splice(hit, 1);
      explosions.push({ ...block, elapsed: 0 });
      score += 10;
      callbacks.onScore(score);
      ball.vy = -ball.vy;
      if (!blocks.length) {
        if (level < LEVELS.length) loadLevel(level + 1);
        else finish();
        return;
      }
    }

    if (ball.y > H) {
      lives--;
      callbacks.onLives(lives);
      if (lives <= 0) finish();
      else resetBall();
    }
  }

  const sheet = new Image();

  function fill(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = pal.glow;
    ctx.fillRect(x, y, w, h);
    ctx.shadowBlur = 0;
  }

  // Skins sin sprites: mismas cajas que el original, dibujadas con formas.
  function drawShapes() {
    for (const b of blocks) {
      fill(pal.blocks[b.color], b.x + 2, b.y + 2, BLOCK_W - 4, BLOCK_H - 4);
      if (pal.pixel)
        fill("rgba(0,0,0,0.35)", b.x + 6, b.y + BLOCK_H - 8, BLOCK_W - 12, 4);
    }
    for (const exp of explosions) {
      // Ocho fragmentos que encogen a lo largo de la explosión.
      const frame = Math.min(Math.floor((exp.elapsed / EXPLOSION_MS) * 4), 3);
      const size = 12 - frame * 3;
      for (let i = 0; i < 8; i++)
        fill(
          pal.blocks[exp.color],
          exp.x + (i % 4) * 16 + (16 - size) / 2,
          exp.y + Math.floor(i / 4) * 12 + (12 - size) / 2,
          size,
          size,
        );
    }
    fill(pal.paddle, paddle.x, paddle.y, paddle.w, paddle.h);
    fill(pal.paddleEnd, paddle.x, paddle.y, 8, paddle.h);
    fill(pal.paddleEnd, paddle.x + paddle.w - 8, paddle.y, 8, paddle.h);
    if (pal.pixel) return fill(pal.ball, ball.x, ball.y, ball.w, ball.h);
    ctx.fillStyle = pal.ball;
    ctx.shadowColor = pal.ball;
    ctx.shadowBlur = pal.glow;
    ctx.beginPath();
    ctx.arc(
      ball.x + ball.w / 2,
      ball.y + ball.h / 2,
      ball.w / 2,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function draw() {
    if (!loaded) return;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    if (!pal.sprites) return drawShapes();
    for (const b of blocks)
      ctx.drawImage(
        sheet,
        32,
        BLOCK_SY[b.color],
        32,
        16,
        b.x,
        b.y,
        BLOCK_W,
        BLOCK_H,
      );
    for (const exp of explosions) {
      const frame = Math.min(Math.floor((exp.elapsed / EXPLOSION_MS) * 4), 3);
      // El gris no tiene explosión propia: usa la del rojo, como el original.
      const sy = BLOCK_SY[exp.color === "gray" ? "red" : exp.color];
      ctx.drawImage(
        sheet,
        256 + 32 * frame,
        sy,
        32,
        16,
        exp.x,
        exp.y,
        BLOCK_W,
        BLOCK_H,
      );
    }
    ctx.drawImage(
      sheet,
      ...PADDLE_SPRITE,
      paddle.x,
      paddle.y,
      paddle.w,
      paddle.h,
    );
    ctx.drawImage(sheet, ...BALL_SPRITE, ball.x, ball.y, ball.w, ball.h);
  }

  function initGame() {
    score = 0;
    lives = 3;
    over = false;
    lastTime = null;
    paddle.x = (W - paddle.w) / 2;
    keys.ArrowLeft = keys.ArrowRight = false;
    callbacks.onScore(score);
    callbacks.onLives(lives);
    loadLevel(1);
    draw();
  }

  function loop(ts: number) {
    if (paused) return;
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  initGame();
  sheet.src = "/arkanoid/spritesheet.png";
  // decode() decodifica fuera del primer drawImage; destroy() deja paused.
  sheet.decode().then(
    () => {
      loaded = true;
      draw();
      if (!paused) raf = requestAnimationFrame(loop);
    },
    () => console.error("No se pudo cargar el spritesheet de Arkanoid"),
  );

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
      if (loaded) raf = requestAnimationFrame(loop);
    },
    restart: initGame,
    end: finish,
    setSkin(skin) {
      pal = ARKANOID_SKINS[skin];
      draw();
    },
    destroy() {
      cancelAnimationFrame(raf);
      paused = true;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointermove", onPointerMove);
    },
  };
}
