import type { Metadata } from "next";
import Link from "next/link";
import { TitleCrest } from "@/components/Heraldry";
import { getSession, type Profile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { getCourtTitle } from "@/lib/titles";
import { button, cx } from "@/lib/ui";

export const metadata: Metadata = {
  title: "The Royal Court · The OpenBoard",
  description: "The club's members, ranked by Elo.",
};

const LIMIT = 100;
const ROMAN = ["I", "II", "III"];

type Row = Pick<Profile, "id" | "username" | "rating" | "games_played" | "wins" | "losses" | "draws">;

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
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-12 lg:py-16">
      <header className="max-w-2xl animate-rise">
        <p className="eyebrow">Standings</p>
        <h1 className="mt-4 font-serif text-[3.25rem] font-medium leading-[1] tracking-[-0.01em] text-bone sm:text-[4rem]">
          The Royal Court
        </h1>
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-ash">
          Members ranked by Elo. Titles are won at the board, and lost there too.
        </p>
      </header>

      {rows.length === 0 ? (
        <div className="mt-14 border-t border-rule py-14 text-center">
          <p className="font-serif text-2xl italic text-smoke">The court has yet to convene.</p>
          <Link href="/play" className={`${button({ variant: "secondary" })} mt-6`}>
            Play the first rated game
          </Link>
        </div>
      ) : (
        <table className="mt-14 w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-rule-strong text-[0.6875rem] uppercase tracking-[0.18em] text-smoke">
              <th scope="col" className="w-14 py-3 pr-2 font-semibold sm:w-20">
                Rank
              </th>
              <th scope="col" className="py-3 pr-4 font-semibold">
                Member
              </th>
              <th scope="col" className="py-3 pr-4 text-right font-semibold">
                Elo
              </th>
              <th scope="col" className="hidden py-3 pr-4 text-right font-semibold sm:table-cell">
                Games
              </th>
              <th scope="col" className="py-3 text-right font-semibold md:pr-6">
                Win rate
              </th>
              <th scope="col" className="hidden py-3 text-right font-semibold md:table-cell">
                W · L · D
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => {
              const rank = i + 1;
              const title = getCourtTitle(p.rating).name;
              const winRate = p.games_played ? Math.round((p.wins / p.games_played) * 100) : null;
              const isMe = p.id === me;
              return (
                <tr
                  key={p.id}
                  className={cx(
                    "border-b border-rule transition-colors hover:bg-white/[0.02]",
                    isMe && "bg-brass/[0.06] shadow-[inset_2px_0_0_var(--color-brass)]",
                  )}
                >
                  <td className="py-4 pr-2">
                    {rank <= 3 ? (
                      <span className="pl-3 font-serif text-2xl font-medium text-brass-light">{ROMAN[rank - 1]}</span>
                    ) : (
                      <span className="pl-3 text-sm text-smoke tnum">{rank}</span>
                    )}
                  </td>
                  <td className="py-4 pr-4">
                    <div className="flex items-center gap-3">
                      <TitleCrest title={title} className="h-6 w-6 shrink-0 text-brass" />
                      <div className="min-w-0 leading-tight">
                        <p className="truncate text-[0.9375rem] font-medium text-bone">
                          {p.username}
                          {isMe && <span className="ml-2 text-xs font-normal text-smoke">you</span>}
                        </p>
                        <p className="mt-0.5 text-xs text-smoke">{title}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 pr-4 text-right text-[0.9375rem] font-medium text-bone tnum">{p.rating}</td>
                  <td className="hidden py-4 pr-4 text-right text-sm text-ash tnum sm:table-cell">{p.games_played}</td>
                  <td className="py-4 text-right md:pr-6">
                    {winRate === null ? (
                      <span className="text-sm text-smoke">—</span>
                    ) : (
                      <span className="inline-flex items-center gap-3 text-sm text-ash tnum">
                        <span className="hidden h-px w-12 bg-rule-strong lg:block" aria-hidden="true">
                          <span className="block h-px bg-brass" style={{ width: `${winRate}%` }} />
                        </span>
                        {winRate}%
                      </span>
                    )}
                  </td>
                  <td className="hidden py-4 text-right text-sm text-smoke tnum md:table-cell">
                    {p.wins} · {p.losses} · {p.draws}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {rows.length > 0 && (
        <p className="mt-6 text-xs text-smoke">
          The top {LIMIT} members. Ratings change only in rated games, settled by the house when each game ends.
        </p>
      )}
    </main>
  );
}
