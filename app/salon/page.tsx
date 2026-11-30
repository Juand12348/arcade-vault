import { Suspense } from "react";
import { HallOfFame } from "@/components/hall-of-fame";
import {
  getGames,
  getLeaderboard,
  type GameRef,
  type LeaderboardRow,
} from "@/lib/supabase/scores";

async function SalonContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { juego } = await searchParams;
  let games: GameRef[] = [];
  let rows: LeaderboardRow[] = [];
  let failed = false;
  let activeId = "";
  try {
    games = await getGames();
    activeId = games.find((g) => g.id === juego)?.id ?? games[0]?.id ?? "";
    if (activeId) rows = await getLeaderboard(activeId);
  } catch {
    failed = true;
  }
  return (
    <HallOfFame games={games} activeId={activeId} rows={rows} failed={failed} />
  );
}

export default function SalonPage(props: PageProps<"/salon">) {
  return (
    <Suspense fallback={<HallOfFame loading />}>
      <SalonContent searchParams={props.searchParams} />
    </Suspense>
  );
}
