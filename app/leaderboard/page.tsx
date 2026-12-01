import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import LiveLeaderboard from "@/components/leaderboard/LiveLeaderboard";
import { BOARD_COLUMNS, BOARD_LIMIT, type BoardRow } from "@/lib/player";
import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { button } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Leaderboard · The OpenBoard",
  description: "Every player on The OpenBoard, ranked by Elo and updated live as games end.",
};

export default async function LeaderboardPage() {
  const supabase = await createClient();
  const [{ data }, session] = await Promise.all([
    supabase
      .from("profiles")
      .select(BOARD_COLUMNS)
      .order("rating", { ascending: false })
      .order("games_played", { ascending: false })
      .order("username", { ascending: true })
      .limit(BOARD_LIMIT),
    getSession(),
  ]);
  const rows = (data ?? []) as unknown as BoardRow[];

  return (
    <main className="flex flex-1 flex-col">
      <div className="relative">
        <div className="checker-field pointer-events-none absolute inset-0 h-[30rem]" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-5xl px-5 pb-24 pt-14 lg:pt-20">
          <header className="max-w-3xl animate-rise">
            <p className="label text-signal">Leaderboard</p>
            <h1 className="mt-5 text-[clamp(2.75rem,6vw,5rem)] font-semibold leading-[0.95] tracking-[-0.045em] text-fg">
              Rankings
            </h1>
            <p className="mt-5 max-w-lg text-[1.0625rem] leading-relaxed text-fg-2">
              Every player, ordered by Elo. Titles update with each rated result.
            </p>
          </header>

          {rows.length === 0 ? (
            <div className="mt-14 rounded-[22px] border border-dashed border-line-strong px-6 py-16 text-center">
              <p className="text-xl font-semibold tracking-[-0.02em] text-fg">No rated games yet</p>
              <Link href="/play" className={`${button({ variant: "secondary" })} mt-6`}>
                Play the first rated game
              </Link>
            </div>
          ) : (
            <LiveLeaderboard initialRows={rows} me={session?.userId ?? null} />
          )}
        </div>
      </div>
      <Footer />
    </main>
  );
}
