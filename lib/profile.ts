import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Row shape of public.profiles (supabase/schema.sql). */
export type Profile = {
  id: string;
  username: string;
  rating: number;
  games_played: number;
  wins: number;
  losses: number;
  draws: number;
  created_at: string;
  updated_at: string;
};

export type Session = {
  userId: string;
  email: string | null;
  /** Null if the profile row is missing (e.g. schema.sql not yet applied). */
  profile: Profile | null;
};

/**
 * The signed-in player and their profile, or null when signed out.
 * Cached per request so the nav bar and the page share one lookup.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return null;

  const userId = data.claims.sub;
  const email = typeof data.claims.email === "string" ? data.claims.email : null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, rating, games_played, wins, losses, draws, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle<Profile>();

  return { userId, email, profile: profile ?? null };
});
