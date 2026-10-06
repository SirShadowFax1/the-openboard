import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Footer from "@/components/Footer";
import ProfileView, { type RecentGame } from "@/components/profile/ProfileView";
import { proclaim } from "@/lib/chess";
import { getSession } from "@/lib/profile";
import { timeControlLabel, UUID_PATTERN, type Termination } from "@/lib/online";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Your Standing · The OpenBoard",
};

type FinishedRow = {
  id: string;
  result: "white" | "black" | "draw";
  termination: Termination;
  white_id: string | null;
  white_elo_delta: number | null;
  black_elo_delta: number | null;
  time_control: number;
  white: { username: string } | null;
  black: { username: string } | null;
};

async function loadRecent(userId: string): Promise<RecentGame[]> {
  if (!UUID_PATTERN.test(userId)) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("games")
    .select(
      "id, result, termination, white_id, white_elo_delta, black_elo_delta, time_control, " +
        "white:profiles!games_white_id_fkey(username), black:profiles!games_black_id_fkey(username)",
    )
    .eq("status", "finished")
    .or(`white_id.eq.${userId},black_id.eq.${userId}`)
    .order("ended_at", { ascending: false })
    .limit(8);

  return ((data ?? []) as unknown as FinishedRow[]).map((g) => {
    const asWhite = g.white_id === userId;
    const outcome = g.result === "draw" ? "draw" : (g.result === "white") === asWhite ? "win" : "loss";
    return {
      id: g.id,
      outcome,
      opponent: (asWhite ? g.black?.username : g.white?.username) ?? "Unknown",
      delta: asWhite ? g.white_elo_delta : g.black_elo_delta,
      termination: proclaim(g.termination, null).label,
      timeControl: timeControlLabel(g.time_control),
    };
  });
}

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/profile");

  const { profile } = session;
  if (!profile) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-16">
        <p className="label text-signal">Your standing</p>
        <h1 className="mt-4 text-5xl font-semibold tracking-[-0.04em] text-fg">No profile on record</h1>
        <p className="mt-4 text-fg-2">
          You are signed in, but this account has no player profile. Run{" "}
          <code className="rounded-md bg-raised px-1.5 py-0.5 font-mono text-sm text-fg">supabase/schema.sql</code> in the
          Supabase SQL editor, then register a new account.
        </p>
      </main>
    );
  }

  const recent = await loadRecent(session.userId);

  return (
    <main className="flex flex-1 flex-col">
      <ProfileView profile={profile} recent={recent} />
      <Footer />
    </main>
  );
}
