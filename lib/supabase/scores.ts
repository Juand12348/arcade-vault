import { createClient } from "@/lib/supabase/server";

export type LeaderboardRow = {
  id: string;
  name: string;
  score: number;
  created_at: string;
};
export type GameRef = { id: string; title: string };

export async function getLeaderboard(
  gameId: string,
  limit = 10,
): Promise<LeaderboardRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scores")
    .select("id, name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data;
}

export type GameStats = { best: number | null; plays: number };

export async function getGameStats(gameId: string): Promise<GameStats> {
  const supabase = await createClient();
  // count exacto ignora el limit: una sola consulta da el máximo y el total.
  const { data, count, error } = await supabase
    .from("scores")
    .select("score", { count: "exact" })
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);
  return { best: data[0]?.score ?? null, plays: count ?? 0 };
}

export async function getGames(): Promise<GameRef[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("games")
    .select("id, title")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data;
}
