"use client";

import { useRouter } from "next/navigation";
import type { LeaderboardRow } from "@/lib/supabase/scores";

const fmt = (n: number) => n.toLocaleString("es-ES");
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
const medal = (i: number) =>
  i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "";

type Props = {
  rows: LeaderboardRow[];
  loading?: boolean;
  error?: boolean;
  // Sin onRetry (uso desde el servidor) reintenta recargando los datos de la ruta.
  onRetry?: () => void;
};

export function Leaderboard({
  rows,
  loading = false,
  error = false,
  onRetry,
}: Props) {
  const router = useRouter();

  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>

      {loading &&
        Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="lb-row lb-skeleton" aria-hidden="true">
            <div className="rk">#{String(i + 1).padStart(2, "0")}</div>
            <div className="pl">
              <span className="bar" />
            </div>
            <div className="sc">
              <span className="bar" />
            </div>
          </div>
        ))}
      {loading && <span className="sr-only">Cargando ranking…</span>}

      {!loading && error && (
        <div className="lb-state" role="alert">
          <p className="pixel" style={{ color: "var(--magenta)" }}>
            NO SE PUDO CARGAR EL RANKING
          </p>
          <button
            type="button"
            className="btn yellow"
            onClick={onRetry ?? (() => router.refresh())}
          >
            REINTENTAR
          </button>
        </div>
      )}

      {!loading && !error && rows.length === 0 && (
        <div className="lb-state">
          <p className="pixel">AÚN NO HAY PUNTUACIONES</p>
          <p className="lb-hint">
            Termina una partida y guarda la tuya para abrir el ranking.
          </p>
        </div>
      )}

      {!loading &&
        !error &&
        rows.map((r, i) => (
          <div key={r.id} className={"lb-row" + medal(i)}>
            <div className="rk">#{String(i + 1).padStart(2, "0")}</div>
            <div className="pl">
              {r.name}
              <div className="lb-date">{fmtDate(r.created_at)}</div>
            </div>
            <div className="sc">{fmt(r.score)}</div>
          </div>
        ))}
    </div>
  );
}
