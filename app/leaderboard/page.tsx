import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Trophy } from "lucide-react";
import TitleCrest from "@/components/TitleCrest";
import { getSession, type Profile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { getCourtTitle } from "@/lib/titles";

export const metadata: Metadata = {
  title: "The Royal Court · The OpenBoard",
  description: "The club's players ranked by Elo rating.",
};

const LIMIT = 100;

type Row = Pick<Profile, "id" | "username" | "rating" | "games_played" | "wins" | "losses" | "draws">;

/** Gold, silver and bronze shields for the top three; a plain shield after that. */
function RankCrest({ rank }: { rank: number }) {
  const medal =
    rank === 1
      ? "from-[#f6e7a8] via-[#d4af37] to-[#8a6a14] text-ink"
      : rank === 2
        ? "from-[#f2f2f2] via-[#b8b8b8] to-[#6f6f6f] text-ink"
        : rank === 3
          ? "from-[#f0c79a] via-[#b87333] to-[#6e3f17] text-parchment-light"
          : "from-[#4a4640] via-[#2b2825] to-[#1b1916] text-parchment";
  return (
    <span
      className={`relative inline-flex h-10 w-9 items-center justify-center bg-gradient-to-b font-display text-sm font-black shadow-[0_2px_6px_rgba(0,0,0,0.5)] ${medal}`}
      style={{ clipPath: "polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%)" }}
      aria-label={`Rank ${rank}`}
    >
      <span className="-mt-1.5">{rank}</span>
    </span>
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
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-10">
      <div className="text-center">
        <Crown className="mx-auto h-10 w-10 text-gold drop-shadow-[0_0_12px_rgba(232,207,122,0.35)]" strokeWidth={1.5} aria-hidden="true" />
        <p className="mt-3 font-display text-xs tracking-[0.4em] text-parchment/60 uppercase">By Order of the Crown</p>
        <h1 className="mt-1 font-display text-4xl font-black sm:text-5xl">
          <span className="gold-text">The Royal Court</span>
        </h1>
        <p className="mt-2 text-lg text-parchment/80 italic">The members of the club, ranked by their deeds upon the board.</p>
      </div>

      {rows.length === 0 ? (
        <p className="mt-10 rounded-md border border-dashed border-gold/25 px-4 py-10 text-center text-parchment/60 italic">
          The court stands empty. Be the first to swear fealty.
        </p>
      ) : (
        <div className="parchment relative mt-8 overflow-hidden rounded-md border-2 border-gold/60">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-walnut/30 font-display text-[0.7rem] tracking-[0.2em] text-ink-soft uppercase">
                <th scope="col" className="w-16 px-3 py-3 text-center">Rank</th>
                <th scope="col" className="px-3 py-3">Player</th>
                <th scope="col" className="px-3 py-3 text-right">Elo</th>
                <th scope="col" className="hidden px-3 py-3 text-right sm:table-cell">Battles</th>
                <th scope="col" className="px-3 py-3 text-right">Win Rate</th>
                <th scope="col" className="hidden px-3 py-3 text-right md:table-cell">W / L / D</th>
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
                    className={`border-b border-walnut/15 last:border-0 ${
                      isMe ? "bg-gold/25" : rank <= 3 ? "bg-walnut/[0.06]" : "even:bg-walnut/[0.03]"
                    }`}
                  >
                    <td className="px-3 py-2 text-center">
                      <RankCrest rank={rank} />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold/70 bg-walnut text-gold-light">
                          <TitleCrest title={title} />
                        </span>
                        <div className="min-w-0 leading-tight">
                          <p className="truncate font-display font-bold text-ink">
                            {p.username}
                            {isMe && <span className="ml-1.5 text-xs font-normal text-ink-soft">(you)</span>}
                          </p>
                          <p className="text-sm text-ink-soft">{title}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-display text-lg font-black text-walnut tabular-nums">{p.rating}</td>
                    <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">{p.games_played}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {winRate === null ? <span className="text-ink-soft/60 italic">—</span> : `${winRate}%`}
                    </td>
                    <td className="hidden px-3 py-2 text-right text-ink-soft tabular-nums md:table-cell">
                      {p.wins} / {p.losses} / {p.draws}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 text-center text-parchment/60">
        <Trophy className="mr-1 inline h-4 w-4 align-[-2px] text-gold" aria-hidden="true" />
        Showing the top {LIMIT}. Rise through the ranks in the{" "}
        <Link href="/play" className="text-gold-light underline decoration-gold/50 underline-offset-4 hover:text-gold">
          lists
        </Link>
        .
      </p>
    </main>
  );
}
