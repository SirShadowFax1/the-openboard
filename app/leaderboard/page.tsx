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
            <div className="mt-14 overflow-hidden rounded-[22px] border border-line bg-panel">
              <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] gap-4 border-b border-line px-5 py-3 sm:px-6">
                <span className="label text-fg-3">#</span>
                <span className="label text-fg-3">Player</span>
                <span className="label text-fg-3">Elo</span>
              </div>
              <ol aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-line px-5 py-4 last:border-b-0 sm:px-6">
                    <span className="font-mono text-sm text-fg-3/60">{i + 1}</span>
                    <span className="flex items-center gap-3">
                      <span className="h-9 w-9 rounded-[10px] bg-white/[0.05]" />
                      <span className="h-2.5 w-32 rounded-full bg-white/[0.06]" />
                    </span>
                    <span className="h-2.5 w-10 rounded-full bg-white/[0.06]" />
                  </li>
                ))}
              </ol>
              <div className="flex flex-col items-start justify-between gap-5 border-t border-line bg-raised/60 px-5 py-6 sm:flex-row sm:items-center sm:px-6">
                <div>
                  <p className="text-lg font-semibold tracking-[-0.02em] text-fg">No rated games yet</p>
                  <p className="mt-1 text-sm text-fg-2">The first rated result takes the top spot.</p>
                </div>
                <Link href="/play" className={button({ variant: "primary" })}>
                  Play the first rated game
                </Link>
              </div>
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
