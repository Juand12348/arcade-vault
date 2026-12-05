import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import { ASTEROIDS_SKINS, type AsteroidsPalette } from "./skins";

// Motor de Asteroids portado de references/started-games/02-asteroids/game.js.
// Sin globals de módulo: todo el estado vive en la clausura de createAsteroids.

export type AsteroidsCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void; // al llegar a 0 vidas o al llamar a end()
};

export type AsteroidsEngine = {
  pause(): void;
  resume(): void;
  restart(): void; // reinicia puntuación, vidas y nivel
  end(): void; // fuerza el fin de partida (botón FIN)
  setSkin(skin: SkinId): void; // solo aspecto; no reinicia la partida
  destroy(): void; // quita listeners y cancela requestAnimationFrame
};

const W = 800;
const H = 600;
const RADII = [0, 16, 30, 50];
const SPEEDS = [0, 85, 55, 32];
const POINTS = [0, 100, 50, 20];
const POWERUP_DROP_CHANCE = 0.15;
const POWERUP_DURATION = 5;
const POWERUP_TTL = 12;
const TRIPLE_SPREAD = 0.18;

const GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "Space"];

type Keys = Record<string, boolean>;

const wrap = (v: number, max: number) => ((v % max) + max) % max;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));

// Traza una polilínea local colocada en (x, y) y girada; en skins pixeladas, a base de bloques.
function strokeShape(
  ctx: CanvasRenderingContext2D,
  pal: AsteroidsPalette,
  points: [number, number][],
  {
    x,
    y,
    angle = 0,
    color,
    width,
    closed = true,
    join = "round" as CanvasLineJoin,
  }: {
    x: number;
    y: number;
    angle?: number;
    color: string;
    width: number;
    closed?: boolean;
    join?: CanvasLineJoin;
  },
) {
  ctx.save();
  if (pal.pixel) {
    const px = pal.pixel;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const world = points.map(([a, b]) => [
      x + a * cos - b * sin,
      y + a * sin + b * cos,
    ]);
    if (closed) world.push(world[0]);
    ctx.fillStyle = color;
    for (let i = 1; i < world.length; i++) {
      const [x0, y0] = world[i - 1];
      const [x1, y1] = world[i];
      const steps =
        Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / px) || 1;
      for (let s = 0; s <= steps; s++) {
        const bx = Math.floor((x0 + ((x1 - x0) * s) / steps) / px) * px;
        const by = Math.floor((y0 + ((y1 - y0) * s) / steps) / px) * px;
        ctx.fillRect(bx, by, px, px);
      }
    }
  } else {
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = join;
    ctx.shadowColor = color;
    ctx.shadowBlur = pal.glow;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++)
      ctx.lineTo(points[i][0], points[i][1]);
    if (closed) ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

class Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl = 1.1;
  radius = 2;
  dead = false;

  constructor(x: number, y: number, angle: number) {
    const SPEED = 520;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, pal: AsteroidsPalette) {
    ctx.save();
    ctx.fillStyle = pal.bullet;
    ctx.shadowColor = pal.bullet;
    ctx.shadowBlur = pal.glow;
    if (pal.pixel) {
      const px = pal.pixel;
      ctx.fillRect(
        Math.floor(this.x / px) * px,
        Math.floor(this.y / px) * px,
        px * 2,
        px * 2,
      );
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

class Asteroid {
  x: number;
  y: number;
  size: number;
  radius: number;
  dead = false;
  vx: number;
  vy: number;
  rotSpeed = rand(-1.2, 1.2);
  rot = rand(0, Math.PI * 2);
  verts: [number, number][] = [];

  constructor(x: number, y: number, size = 3) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = RADII[size];

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;

    const n = randInt(8, 13);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split(): Asteroid[] {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw(ctx: CanvasRenderingContext2D, pal: AsteroidsPalette) {
    strokeShape(ctx, pal, this.verts, {
      x: this.x,
      y: this.y,
      angle: this.rot,
      color: pal.asteroid,
      width: 1.5,
    });
  }
}

class PowerUp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius = 12;
  ttl = POWERUP_TTL;
  dead = false;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(20, 40);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, pal: AsteroidsPalette) {
    if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
    const pulse = 0.85 + Math.sin(performance.now() / 150) * 0.15;
    const r = this.radius * pulse;
    strokeShape(
      ctx,
      pal,
      [
        [-r, -r],
        [r, -r],
        [r, r],
        [-r, r],
      ],
      {
        x: this.x,
        y: this.y,
        angle: Math.PI / 4,
        color: pal.powerUp,
        width: 2,
        join: "miter",
      },
    );
    ctx.fillStyle = pal.powerUp;
    ctx.font = "bold 12px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("3x", this.x, this.y);
  }
}

class Ship {
  tripleShot = 0;
  x = 0;
  y = 0;
  angle = 0;
  vx = 0;
  vy = 0;
  radius = 12;
  thrusting = false;
  invincible = 0;
  shootCooldown = 0;
  dead = false;

  constructor() {
    this.reset();
  }

  reset() {
    this.x = W / 2;
    this.y = H / 2;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.thrusting = false;
    this.invincible = 3;
    this.shootCooldown = 0;
    this.dead = false;
  }

  update(dt: number, keys: Keys) {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleShot > 0) this.tripleShot -= dt;

    const ROT = 3.5; // rad/s
    const THRUST = 260; // px/s²
    const DRAG = 0.987;

    if (keys.ArrowLeft) this.angle -= ROT * dt;
    if (keys.ArrowRight) this.angle += ROT * dt;

    this.thrusting = !!keys.ArrowUp;
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot(): Bullet[] {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.tripleShot > 0) {
      return [
        new Bullet(ox, oy, this.angle - TRIPLE_SPREAD),
        new Bullet(ox, oy, this.angle),
        new Bullet(ox, oy, this.angle + TRIPLE_SPREAD),
      ];
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw(ctx: CanvasRenderingContext2D, pal: AsteroidsPalette) {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0)
      return;

    const at = { x: this.x, y: this.y, angle: this.angle, width: 1.5 };
    strokeShape(
      ctx,
      pal,
      [
        [20, 0],
        [-12, -9],
        [-7, 0],
        [-12, 9],
      ],
      { ...at, color: pal.ship },
    );

    if (this.thrusting && Math.random() > 0.35) {
      strokeShape(
        ctx,
        pal,
        [
          [-8, -4],
          [-8 - rand(6, 14), 0],
          [-8, 4],
        ],
        { ...at, color: pal.flame, closed: false },
      );
    }
  }
}

class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life = rand(0.4, 1.1);
  ttl = this.life;
  dead = false;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, pal: AsteroidsPalette) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.ttl / this.life);
    strokeShape(
      ctx,
      pal,
      [
        [0, 0],
        [-this.vx * 0.05, -this.vy * 0.05],
      ],
      { x: this.x, y: this.y, color: pal.particle, width: 1, closed: false },
    );
    ctx.restore();
  }
}

export function createAsteroids(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsEngine {
  const ctx = canvas.getContext("2d")!;

  let pal = ASTEROIDS_SKINS[DEFAULT_SKIN];
  const keys: Keys = {};
  const justPressed: Keys = {};

  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let state: "playing" | "dead" | "gameover" = "playing";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;
  let paused = false;
  let lastTime: number | null = null;
  let raf = 0;

  // Evita scroll y que Espacio active un botón enfocado, salvo al escribir en un campo (modal).
  const swallow = (e: KeyboardEvent) => {
    if (!GAME_KEYS.includes(e.code)) return;
    if (e.target instanceof HTMLElement && e.target.closest("input, textarea"))
      return;
    e.preventDefault();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    swallow(e);
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    swallow(e); // Firefox activa el botón en keyup
    keys[e.code] = false;
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  function pressed(code: string) {
    const val = justPressed[code];
    justPressed[code] = false;
    return val;
  }

  function setScore(v: number) {
    score = v;
    callbacks.onScore(score);
  }
  function setLives(v: number) {
    lives = v;
    callbacks.onLives(lives);
  }
  function setLevel(v: number) {
    level = v;
    callbacks.onLevel(level);
  }

  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    state = "playing";
    justPressed.Space = false;
    setScore(0);
    setLives(3);
    setLevel(1);
    spawnAsteroids(4);
  }

  function nextLevel() {
    setLevel(level + 1);
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  }

  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    setLives(lives - 1);
    if (lives <= 0) {
      state = "gameover";
      callbacks.onGameOver(score);
    } else {
      state = "dead";
      deadTimer = 2;
    }
  }

  function updateParticles(dt: number) {
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => !p.dead);
  }

  function update(dt: number) {
    if (state === "gameover") {
      updateParticles(dt);
      return;
    }

    if (state === "dead") {
      deadTimer -= dt;
      updateParticles(dt);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }

    if (pressed("Space")) bullets.push(...ship.tryShoot());

    ship.update(dt, keys);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    particles.forEach((p) => p.update(dt));
    powerUps.forEach((p) => p.update(dt));

    bullets = bullets.filter((b) => !b.dead);
    particles = particles.filter((p) => !p.dead);
    powerUps = powerUps.filter((p) => !p.dead);

    for (const p of powerUps) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }

    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    let gained = 0;
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          gained += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    if (gained) setScore(score + gained);
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    if (asteroids.length === 0 && state === "playing") nextLevel();
  }

  function draw() {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx, pal));
    asteroids.forEach((a) => a.draw(ctx, pal));
    powerUps.forEach((p) => p.draw(ctx, pal));
    bullets.forEach((b) => b.draw(ctx, pal));
    ship.draw(ctx, pal);

    // Único elemento del HUD que se queda en el canvas (ver spec, Decisiones).
    if (ship.tripleShot > 0) {
      ctx.font = "15px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = pal.powerUp;
      ctx.fillText(`3x  ${ship.tripleShot.toFixed(1)}s`, 14, 26);
    }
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
  draw();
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
    restart() {
      initGame();
      draw();
    },
    end() {
      if (state === "gameover") return;
      state = "gameover";
      callbacks.onGameOver(score);
    },
    setSkin(skin) {
      pal = ASTEROIDS_SKINS[skin];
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
