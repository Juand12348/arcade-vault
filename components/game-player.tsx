"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Leaderboard } from "@/components/leaderboard";
import { AsteroidsScreen } from "@/components/asteroids-screen";
import type { Game } from "@/lib/games";
import { useSession } from "@/lib/session";
import { fetchLeaderboard } from "@/lib/supabase/fetch-leaderboard";
import type { LeaderboardRow } from "@/lib/supabase/scores";
import { submitScore } from "@/lib/supabase/submit-score";

const LIVES = 3;
const fmt = (n: number) => n.toLocaleString("es-ES");

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const [score, setScore] = useState(0);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // null = usar el nombre de la sesión (que se carga tras hidratar) o "INVITADO".
  const [edited, setEdited] = useState<string | null>(null);
  const [lives, setLives] = useState(LIVES);
  const [engineLevel, setEngineLevel] = useState(1);
  const [runId, setRunId] = useState(0);
  const [endSignal, setEndSignal] = useState(0);

  const name = edited ?? user?.name ?? "INVITADO";
  const level = engineLevel;

  // null = cargando; se conservan las filas anteriores mientras se recarga tras guardar.
  const [board, setBoard] = useState<{ rows: LeaderboardRow[]; error: boolean } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let stale = false; // evita que una respuesta antigua pise a una más reciente
    fetchLeaderboard(game.id).then(({ rows, error }) => {
      if (!stale) setBoard({ rows, error: error !== null });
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
    const { error } = await submitScore({ gameId: game.id, name, score });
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
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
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
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(lives).trim()}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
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

      <div className="crt">
        <div className="crt-screen">
          <AsteroidsScreen
            paused={paused}
            runId={runId}
            endSignal={endSignal}
            onScore={setScore}
            onLives={setLives}
            onLevel={setEngineLevel}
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

      <div style={{ marginTop: 28 }}>
        <Leaderboard
          rows={board?.rows ?? []}
          loading={board === null}
          error={board?.error ?? false}
          onRetry={() => {
            setBoard(null);
            setReloadKey((k) => k + 1);
          }}
        />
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
                ▸ NO SE PUDO GUARDAR. REVISA TU CONEXIÓN E INTÉNTALO DE NUEVO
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
