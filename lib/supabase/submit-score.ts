import { createClient } from "@/lib/supabase/client";

export async function submitScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<{ error: string | null }> {
  const { error } = await createClient()
    .from("scores")
    .insert({ game_id: input.gameId, name: input.name, score: input.score });
  return { error: error?.message ?? null };
}
