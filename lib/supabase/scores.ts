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

export async function getGames(): Promise<GameRef[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("games")
    .select("id, title")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data;
}
