import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GAMES } from "@/lib/games";
import { Leaderboard } from "@/components/leaderboard";
import { getGameStats, getLeaderboard, type GameStats } from "@/lib/supabase/scores";

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

const MAGENTA = { color: "var(--magenta)", textShadow: "0 0 6px rgba(255,0,110,0.5)" };

// undefined = cargando, null = error de Supabase; en ambos casos se muestra "—".
function StatCells({ stats }: { stats: GameStats | null | undefined }) {
  return (
    <>
      <div><div className="l">Partidas</div><div className="v">{stats ? stats.plays.toLocaleString("es-ES") : "—"}</div></div>
      <div><div className="l">Mejor global</div><div className="v" style={MAGENTA}>{stats?.best == null ? "—" : stats.best.toLocaleString("es-ES")}</div></div>
    </>
  );
}

async function LiveStatCells({ id }: { id: string }) {
  return <StatCells stats={await getGameStats(id).catch(() => null)} />;
}

async function LiveLeaderboard({ id }: { id: string }) {
  const rows = await getLeaderboard(id).catch(() => null);
  return <Leaderboard rows={rows ?? []} error={rows === null} />;
}

async function GameDetail({ params }: Pick<PageProps<"/juegos/[id]">, "params">) {
  const { id } = await params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <Image src={game.cover} alt={`Captura de ${game.title}`} fill sizes="(max-width: 900px) 100vw, 700px" style={{ objectFit: "cover" }} priority />
        </div>
        <div style={{ marginTop: 20 }} className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <Suspense fallback={<StatCells stats={undefined} />}>
              <LiveStatCells id={id} />
            </Suspense>
            <div><div className="l">Dificultad</div><div className="v" style={{ color: "var(--yellow)", textShadow: "0 0 6px rgba(245,255,0,0.5)" }}>★ ★ ★ ☆ ☆</div></div>
          </div>
          <div className="detail-actions">
            <Link href={`/juegos/${game.id}/jugar`} className="btn xl pulse">▶  JUGAR AHORA</Link>
            <Link href="/juegos" className="btn ghost lg">VOLVER AL VAULT</Link>
          </div>
        </div>
      </div>

      <aside>
        <Suspense fallback={<Leaderboard rows={[]} loading />}>
          <LiveLeaderboard id={id} />
        </Suspense>
      </aside>
    </div>
  );
}

// params se lee dentro de <Suspense>: con cacheComponents mantiene el App Shell sin atarlo a una URL.
export default function Page(props: PageProps<"/juegos/[id]">) {
  return (
    <Suspense fallback={null}>
      <GameDetail params={props.params} />
    </Suspense>
  );
}
