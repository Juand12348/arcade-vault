import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/game-player";
import { GAMES } from "@/lib/games";
import { getLeaderboard } from "@/lib/supabase/scores";

// El await de params bloquea a propósito (404 real): se excluye de la validación de navegación instantánea.
export const instant = false;

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

// params se lee fuera de <Suspense> para que un id inválido responda 404 de verdad
// (con generateStaticParams, esto además conserva ISR).
export default async function Page(props: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await props.params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();
  // Sin await: el top 10 llega por streaming en el HTML, dentro del <Suspense> del reproductor.
  const initialBoard = getLeaderboard(id).then(
    (rows) => ({ rows, error: false }),
    () => ({ rows: [], error: true }),
  );
  return <GamePlayer game={game} initialBoard={initialBoard} />;
}
