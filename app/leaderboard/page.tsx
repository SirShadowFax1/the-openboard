import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import { TitleCrest } from "@/components/Heraldry";
import FriendToggle from "@/components/live/FriendToggle";
import NumberTicker from "@/components/ui/NumberTicker";
import Reveal from "@/components/ui/Reveal";
import SpotlightCard from "@/components/ui/SpotlightCard";
import { getSession, type Profile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { getCourtTitle } from "@/lib/titles";
import { button, cx } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Leaderboard · The OpenBoard",
  description: "Every player on The OpenBoard, ranked by Elo.",
};

const LIMIT = 100;

type Row = Pick<Profile, "id" | "username" | "rating" | "games_played" | "wins" | "losses" | "draws">;

function winRate(p: Row) {
  return p.games_played ? Math.round((p.wins / p.games_played) * 100) : null;
}

/** Second, first, third: the classic podium order. */
function Podium({ rows, me }: { rows: Row[]; me: string | null }) {
  const order = [rows[1], rows[0], rows[2]].map((p, i) => ({ p, rank: [2, 1, 3][i] })).filter((x) => x.p);
  // Bases aligned, heights stepped: first place stands tallest.
  const heights: Record<number, string> = { 1: "sm:pb-16", 2: "sm:pb-9", 3: "sm:pb-6" };
  return (
    <div className="mt-14 grid gap-3 sm:grid-cols-3 sm:items-end">
      {order.map(({ p, rank }, i) => {
        const title = getCourtTitle(p.rating).name;
        return (
          <Reveal key={p.id} delay={i * 90} className={cx(rank === 1 && "order-first sm:order-none")}>
            <SpotlightCard
              className={cx(
                "relative overflow-hidden rounded-[22px] border bg-panel px-6 pb-6 pt-7 text-center",
                heights[rank],
                rank === 1 ? "border-signal/50 border-beam" : "border-line",
              )}
            >
              <span className="label absolute left-5 top-5 text-fg-3">0{rank}</span>
              {p.id === me && <span className="label absolute right-5 top-5 text-signal">You</span>}
              <span
                className={cx(
                  "mx-auto flex h-16 w-16 items-center justify-center rounded-2xl",
                  rank === 1 ? "bg-signal text-white" : "bg-paper text-ink",
                )}
              >
                <TitleCrest title={title} className="h-8 w-8" />
              </span>
              <p className="mt-4 truncate text-lg font-semibold tracking-[-0.02em] text-fg">{p.username}</p>
              <p className="label mt-1 text-fg-3">{title}</p>
              <p className="mt-5 font-mono text-[2.5rem] font-semibold leading-none tracking-[-0.05em] text-fg">
                <NumberTicker value={p.rating} from={800} duration={1400} />
              </p>
              <p className="mt-2 font-mono text-xs text-fg-3">
                {p.wins}W · {p.losses}L · {p.draws}D
              </p>
            </SpotlightCard>
          </Reveal>
        );
      })}
    </div>
  );
}

export default async function LeaderboardPage() {
  const supabase = await createClient();
  const [{ data }, session] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, rating, games_played, wins, losses, draws")
      .order("rating", { ascending: false })
      .order("games_played", { ascending: false })
      .order("username", { ascending: true })
      .limit(LIMIT),
    getSession(),
  ]);
  const rows = (data ?? []) as Row[];
  const me = session?.userId ?? null;

  return (
    <main className="flex flex-1 flex-col">
      <div className="relative">
        <div className="checker-field pointer-events-none absolute inset-0 h-[30rem]" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-5xl px-5 pb-24 pt-14 lg:pt-20">
          <header className="max-w-3xl animate-rise">
            <p className="label flex items-center gap-3 text-fg-3">
              <span className="text-signal">Leaderboard</span>
              <span className="h-px w-8 bg-line-strong" />
              {String(rows.length).padStart(2, "0")} {rows.length === 1 ? "player" : "players"}
            </p>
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
            <>
              <Podium rows={rows} me={me} />

              <Reveal className="mt-10">
                <div className="overflow-hidden rounded-[22px] border border-line bg-panel">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="label border-b border-line text-fg-3">
                        <th scope="col" className="w-16 py-3.5 pl-5 font-medium">
                          Rank
                        </th>
                        <th scope="col" className="py-3.5 pr-4 font-medium">
                          Player
                        </th>
                        <th scope="col" className="py-3.5 pr-4 text-right font-medium">
                          Elo
                        </th>
                        <th scope="col" className="hidden py-3.5 pr-4 text-right font-medium sm:table-cell">
                          Games
                        </th>
                        <th scope="col" className="py-3.5 pr-5 text-right font-medium md:pr-6">
                          Win rate
                        </th>
                        <th scope="col" className="hidden py-3.5 pr-5 text-right font-medium md:table-cell">
                          W · L · D
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((p, i) => {
                        const title = getCourtTitle(p.rating).name;
                        const rate = winRate(p);
                        const isMe = p.id === me;
                        return (
                          <tr
                            key={p.id}
                            className={cx(
                              "border-b border-line transition-colors last:border-0 hover:bg-white/[0.025]",
                              isMe && "bg-signal/[0.06] shadow-[inset_2px_0_0_var(--color-signal)]",
                            )}
                          >
                            <td className="py-3.5 pl-5 font-mono text-sm text-fg-3">{String(i + 1).padStart(2, "0")}</td>
                            <td className="py-3.5 pr-4">
                              <div className="flex items-center gap-3">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-paper text-ink">
                                  <TitleCrest title={title} className="h-4 w-4" />
                                </span>
                                <div className="min-w-0 leading-tight">
                                  <p className="truncate text-[0.9375rem] font-semibold tracking-[-0.01em] text-fg">
                                    {p.username}
                                    {isMe && <span className="label ml-2 text-signal">You</span>}
                                  </p>
                                  <p className="mt-0.5 text-xs text-fg-3">{title}</p>
                                </div>
                                <FriendToggle player={p} className="ml-auto shrink-0" />
                              </div>
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono text-[0.9375rem] font-semibold text-fg">{p.rating}</td>
                            <td className="hidden py-3.5 pr-4 text-right font-mono text-sm text-fg-2 sm:table-cell">{p.games_played}</td>
                            <td className="py-3.5 pr-5 text-right md:pr-6">
                              {rate === null ? (
                                <span className="font-mono text-sm text-fg-3">—</span>
                              ) : (
                                <span className="inline-flex items-center gap-3 font-mono text-sm text-fg-2">
                                  <span className="hidden h-1 w-14 overflow-hidden rounded-full bg-line lg:block" aria-hidden="true">
                                    <span className="block h-full rounded-full bg-signal" style={{ width: `${rate}%` }} />
                                  </span>
                                  {rate}%
                                </span>
                              )}
                            </td>
                            <td className="hidden py-3.5 pr-5 text-right font-mono text-sm text-fg-3 md:table-cell">
                              {p.wins} · {p.losses} · {p.draws}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Reveal>
              <p className="label mt-5 text-fg-3">
                Top {LIMIT} · ratings update when each rated game ends
              </p>
            </>
          )}
        </div>
      </div>
      <Footer />
    </main>
  );
}
