"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ChallengeState = { error?: string };

export async function createChallenge(_prev: ChallengeState, formData: FormData): Promise<ChallengeState> {
  const seconds = Number(formData.get("seconds"));
  const side = String(formData.get("side") ?? "random");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_game", { seconds, side });
  if (error || !data) {
    return { error: error?.message ?? "The herald could not deliver your challenge. Try again." };
  }
  redirect(`/play/${(data as { id: string }).id}`);
}
