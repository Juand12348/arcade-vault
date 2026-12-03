import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GAMES, type Game } from "@/lib/games";
import { Leaderboard } from "@/components/leaderboard";
import { getGameStats, getLeaderboard, type GameStats } from "@/lib/supabase/scores";

// El await de params bloquea a propósito (404 real): se excluye de la validación de navegación instantánea.
export const instant = false;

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

function GameDetail({ game }: { game: Game }) {
  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <Image src={game.cover} alt={`Captura de ${game.title}`} fill sizes="(max-width: 900px) 100vw, 700px" style={{ objectFit: "cover", objectPosition: game.aspect === "1/2" ? "center 85%" : undefined }} priority />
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
              <LiveStatCells id={game.id} />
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
          <LiveLeaderboard id={game.id} />
        </Suspense>
      </aside>
    </div>
  );
}

// params se lee fuera de <Suspense> para que un id inválido responda 404 de verdad
// (con generateStaticParams, esto además conserva ISR). Los datos de Supabase sí van en Suspense.
export default async function Page(props: PageProps<"/juegos/[id]">) {
  const { id } = await props.params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();
  return <GameDetail game={game} />;
}
