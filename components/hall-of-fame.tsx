import Link from "next/link";
import type { GameRef, LeaderboardRow } from "@/lib/supabase/scores";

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
  games?: GameRef[];
  activeId?: string;
  rows?: LeaderboardRow[];
  failed?: boolean;
  loading?: boolean;
};

export function HallOfFame({
  games = [],
  activeId = "",
  rows = [],
  failed = false,
  loading = false,
}: Props) {
  const retry = activeId ? `/salon?juego=${activeId}` : "/salon";

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <Link
            key={g.id}
            href={`/salon?juego=${g.id}`}
            className={"chip" + (activeId === g.id ? " active" : "")}
          >
            {g.title}
          </Link>
        ))}
      </div>

      {loading && (
        <p className="pixel" style={{ textAlign: "center", fontSize: 12 }}>
          CARGANDO RANKING…
        </p>
      )}

      {failed && (
        <div style={{ textAlign: "center" }} role="alert">
          <p
            className="pixel"
            style={{ fontSize: 12, color: "var(--magenta)" }}
          >
            ▸ NO SE PUDO CONECTAR CON EL RANKING
          </p>
          <Link href={retry} className="btn yellow" style={{ marginTop: 16 }}>
            REINTENTAR
          </Link>
        </div>
      )}

      {!loading && !failed && rows.length === 0 && (
        <p className="pixel" style={{ textAlign: "center", fontSize: 12 }}>
          AÚN NO HAY PUNTUACIONES. ¡SÉ EL PRIMERO EN LLEGAR AL SALÓN!
        </p>
      )}

      {rows.length > 0 && (
        <div className="podium">
          {[1, 0, 2].map((i) => (
            <div
              key={i}
              className={"podium-slot " + ["gold", "silver", "bronze"][i]}
              style={rows[i] ? undefined : { opacity: 0.35 }}
            >
              {i === 0 && (
                <div
                  className="pixel"
                  style={{
                    fontSize: 9,
                    color: "var(--gold)",
                    letterSpacing: "0.18em",
                  }}
                >
                  CAMPEÓN
                </div>
              )}
              <div
                className="rank-num"
                style={i === 0 ? { fontSize: 36, marginTop: 4 } : undefined}
              >
                {String(i + 1).padStart(2, "0")}
              </div>
              <div className="name">{rows[i]?.name ?? "---"}</div>
              {rows[i] && (
                <>
                  <div
                    className="score"
                    style={i === 0 ? { fontSize: 20 } : undefined}
                  >
                    {fmt(rows[i].score)}
                  </div>
                  <div className="date">{fmtDate(rows[i].created_at)}</div>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <div className="hall-table">
          <div className="th">
            <div>RANGO</div>
            <div>JUGADOR</div>
            <div>PUNTUACIÓN</div>
            <div>FECHA</div>
          </div>
          {rows.map((r, i) => (
            <div
              key={r.id}
              className={"tr" + medal(i)}
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="rk">#{String(i + 1).padStart(2, "0")}</div>
              <div className="pl">{r.name}</div>
              <div className="sc">{fmt(r.score)}</div>
              <div className="dt">{fmtDate(r.created_at)}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/juegos" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
