"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Suspense, use, useEffect, useState, type ComponentType } from "react";
import { Leaderboard } from "@/components/leaderboard";
import { TouchControls } from "@/components/touch-controls";
import type { Game } from "@/lib/games";
import { useSession } from "@/lib/session";
import { DEFAULT_SKIN, SKINS, type SkinId } from "@/lib/skins";
import type { LeaderboardRow } from "@/lib/supabase/scores";

type ScreenProps = {
  paused: boolean;
  runId: number;
  endSignal: number;
  skin: SkinId;
  onScore: (n: number) => void;
  onLives: (n: number) => void;
  onLevel: (n: number) => void;
  onLines: (n: number) => void;
  onGameOver: (finalScore: number) => void;
};

// Ocupa toda la .crt-screen, que ya fija el tamaño: sin salto de layout.
const loading = () => <div className="crt-content">CARGANDO…</div>;

// Cada juego del catálogo (lib/games.ts) necesita aquí su pantalla, con
// next/dynamic para descargar solo el motor del juego abierto.
const SCREENS: Record<string, ComponentType<ScreenProps>> = {
  asteroids: dynamic(
    () =>
      import("@/components/asteroids-screen").then((m) => m.AsteroidsScreen),
    { loading },
  ),
  tetris: dynamic(
    () => import("@/components/tetris-screen").then((m) => m.TetrisScreen),
    { loading },
  ),
  arkanoid: dynamic(
    () => import("@/components/arkanoid-screen").then((m) => m.ArkanoidScreen),
    { loading },
  ),
  snake: dynamic(
    () => import("@/components/snake-screen").then((m) => m.SnakeScreen),
    { loading },
  ),
  frogger: dynamic(
    () => import("@/components/frogger-screen").then((m) => m.FroggerScreen),
    { loading },
  ),
};

// Juegos cuya pantalla ya aplica la prop skin; solo en ellos sale el selector.
const SKINNED = new Set([
  "asteroids",
  "tetris",
  "arkanoid",
  "snake",
  "frogger",
]);

// Valores iniciales de cada motor: el HUD sale en el primer pintado (es el LCP)
// sin esperar a que descargue el juego. Deben coincidir con lib/<id>/engine.ts.
const HUD: Record<string, { lives?: number; level?: number; lines?: number }> =
  {
    asteroids: { lives: 3, level: 1 },
    tetris: { level: 1, lines: 0 },
    arkanoid: { lives: 3, level: 1 },
    snake: { level: 1 },
    frogger: { lives: 3, level: 1 },
  };

const fmt = (n: number) => n.toLocaleString("es-ES");

type Board = { rows: LeaderboardRow[]; error: boolean };

// board: undefined = lo que envió el servidor, null = reintentando.
function PlayerBoard({
  initial,
  board,
  onRetry,
}: {
  initial: Promise<Board>;
  board: Board | null | undefined;
  onRetry: () => void;
}) {
  const shown = board === undefined ? use(initial) : board;
  return (
    <Leaderboard
      rows={shown?.rows ?? []}
      loading={shown === null}
      error={shown?.error ?? false}
      onRetry={onRetry}
    />
  );
}

export function GamePlayer({
  game,
  initialBoard,
}: {
  game: Game;
  initialBoard: Promise<Board>;
}) {
  const { user } = useSession();
  const [score, setScore] = useState(0);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // null = usar el nombre de la sesión (que se carga tras hidratar) o "JUGADOR".
  const [edited, setEdited] = useState<string | null>(null);
  // null = el juego no emite ese dato y el HUD no lo muestra.
  const [lives, setLives] = useState<number | null>(
    HUD[game.id]?.lives ?? null,
  );
  const [level, setLevel] = useState<number | null>(
    HUD[game.id]?.level ?? null,
  );
  const [lines, setLines] = useState<number | null>(
    HUD[game.id]?.lines ?? null,
  );
  const [runId, setRunId] = useState(0);
  const [endSignal, setEndSignal] = useState(0);

  const [skin, setSkin] = useState<SkinId>(DEFAULT_SKIN);
  const skinKey = `av_skin_${game.id}`;

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(skinKey);
    } catch {
      // localStorage no disponible: skin por defecto.
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leer localStorage solo es posible en cliente
    setSkin(SKINS.find((s) => s.id === saved)?.id ?? DEFAULT_SKIN);
  }, [skinKey]);

  const chooseSkin = (id: SkinId) => {
    setSkin(id);
    try {
      localStorage.setItem(skinKey, id);
    } catch {
      // modo privado: la elección dura lo que dure la página.
    }
  };

  const name = edited ?? user?.name ?? "JUGADOR";
  const Screen = SCREENS[game.id];

  // Se conservan las filas anteriores mientras se recarga tras guardar.
  const [board, setBoard] = useState<Board | null | undefined>(undefined);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (reloadKey === 0) return; // la primera carga la trae el servidor
    let stale = false; // evita que una respuesta antigua pise a una más reciente
    // import() para no descargar Supabase en la primera carga.
    import("@/lib/supabase/fetch-leaderboard")
      .then((m) => m.fetchLeaderboard(game.id))
      .then(({ rows, error }) => {
        if (!stale) setBoard({ rows, error: error !== null });
      })
      .catch(() => {
        if (!stale) setBoard({ rows: [], error: true });
      });
    return () => {
      stale = true;
    };
  }, [game.id, reloadKey]);

  const restart = () => {
    setScore(0);
    setPaused(false);
    setOver(false);
    setSaved(false);
    setSaveError(false);
    setRunId((n) => n + 1);
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError(false);
    const { error } = await import("@/lib/supabase/submit-score")
      .then((m) => m.submitScore({ gameId: game.id, name, score }))
      .catch(() => ({ error: "sin conexión" }));
    setSaving(false);
    if (error) setSaveError(true);
    else {
      setSaved(true);
      setReloadKey((k) => k + 1);
    }
  };

  const finish = () => setEndSignal((n) => n + 1);

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="hud-stats">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{fmt(score)}</div>
          </div>
          {lives !== null && (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">{"♥ ".repeat(lives).trim()}</div>
            </div>
          )}
          {level !== null && (
            <div className="hud-stat level">
              <div className="l">Nivel</div>
              <div className="v">{String(level).padStart(2, "0")}</div>
            </div>
          )}
          {lines !== null && (
            <div className="hud-stat">
              <div className="l">Líneas</div>
              <div className="v">{lines}</div>
            </div>
          )}
        </div>
        <div className="hud-actions">
          {SKINNED.has(game.id) && (
            <label className="skin-select">
              SKIN
              <select
                value={skin}
                onChange={(e) => {
                  e.currentTarget.blur(); // que Espacio y flechas sigan siendo del juego
                  chooseSkin(e.currentTarget.value as SkinId);
                }}
              >
                {SKINS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button className="btn yellow" onClick={() => setPaused((p) => !p)}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={finish}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      {SKINNED.has(game.id) && (
        <div role="group" aria-label="Skin" className="skin-buttons">
          {SKINS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={skin === s.id ? "btn yellow" : "btn ghost"}
              aria-pressed={skin === s.id}
              onClick={(e) => {
                e.currentTarget.blur(); // que Espacio y flechas sigan siendo del juego
                chooseSkin(s.id);
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      <div className="play-area">
        <div className={game.aspect === "1/2" ? "crt tall" : "crt"}>
          <div className="crt-screen">
            <Screen
              paused={paused}
              runId={runId}
              endSignal={endSignal}
              skin={skin}
              onScore={setScore}
              onLives={setLives}
              onLevel={setLevel}
              onLines={setLines}
              onGameOver={(final) => {
                setScore(final);
                setOver(true);
              }}
            />
            {paused && (
              <div
                className="crt-content"
                style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
              >
                <div>
                  <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                    EN PAUSA
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 11,
                      color: "var(--ink-dim)",
                      marginTop: 10,
                      letterSpacing: "0.16em",
                    }}
                  >
                    PULSA REANUDAR PARA CONTINUAR
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="crt-bottom">
            <span className="led">SEÑAL OK</span>
            <span>{game.title} · CRT-83 · 60 HZ</span>
            <span>CARGA · 1MB</span>
          </div>
        </div>

        <TouchControls gameId={game.id} active={!paused && !over} />
      </div>

      <div style={{ marginTop: 28 }}>
        <Suspense fallback={<Leaderboard rows={[]} loading />}>
          <PlayerBoard
            initial={initialBoard}
            board={board}
            onRetry={() => {
              setBoard(null);
              setReloadKey((k) => k + 1);
            }}
          />
        </Suspense>
      </div>

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{fmt(score)}</div>
            {!saved ? (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) =>
                    setEdited(e.target.value.toUpperCase().slice(0, 10))
                  }
                  placeholder="TUS INICIALES"
                />
                <button className="btn yellow" disabled={saving} onClick={save}>
                  {saving
                    ? "GUARDANDO…"
                    : saveError
                      ? "REINTENTAR"
                      : "GUARDAR PUNTUACIÓN"}
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            {saveError && !saved && (
              <div
                className="mono"
                role="alert"
                style={{ color: "var(--magenta, #ff2bd6)", fontSize: 12 }}
              >
                ▸ NO SE PUDO GUARDAR. REVISA TU CONEXIÓN O VUELVE A INICIAR SESIÓN
              </div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/juegos" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
