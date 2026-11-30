import { createClient } from "@/lib/supabase/client";
import type { LeaderboardRow } from "@/lib/supabase/scores";

export async function fetchLeaderboard(
  gameId: string,
  limit = 10,
): Promise<{ rows: LeaderboardRow[]; error: string | null }> {
  const { data, error } = await createClient()
    .from("scores")
    .select("id, name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  return { rows: data ?? [], error: error?.message ?? null };
}
