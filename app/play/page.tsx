import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Footer from "@/components/Footer";
import { TitleCrest } from "@/components/Heraldry";
import ChallengeForm from "@/components/online/ChallengeForm";
import Reveal from "@/components/ui/Reveal";
import SpotlightCard from "@/components/ui/SpotlightCard";
import { LiveDot } from "@/components/ui/primitives";
import { getSession } from "@/lib/profile";
import { timeControlLabel, type GameStatus, type PlayerInfo } from "@/lib/online";
import { createClient } from "@/lib/supabase/server";
import { getCourtTitle } from "@/lib/titles";
import { button, cx } from "@/lib/ui";

export const metadata: Metadata = {
  title: "The Lists · The OpenBoard",
  description: "Post a challenge, accept an open one, or watch a game in progress.",
};

type LobbyGame = {
  id: string;
  status: GameStatus;
  time_control: number;
  created_by: string | null;
  moves_uci: string[];
  white: PlayerInfo | null;
  black: PlayerInfo | null;
};

/** Open challenges and live games from the last day (older ones are almost certainly abandoned). */
async function loadLobby(): Promise<LobbyGame[]> {
  const supabase = await createClient();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from("games")
    .select(
      "id, status, time_control, created_by, moves_uci, " +
        "white:profiles!games_white_id_fkey(id, username, rating), black:profiles!games_black_id_fkey(id, username, rating)",
    )
    .in("status", ["waiting", "active"])
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(40);
  return (data ?? []) as unknown as LobbyGame[];
}

function Seat({ color, player }: { color: "w" | "b"; player: PlayerInfo | null }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span
        className={cx(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border",
          color === "w" ? "border-black/10 bg-[#f7f3ea] text-ink" : "border-line-strong bg-[#25272c] text-fg",
        )}
        aria-hidden="true"
      >
        {player && <TitleCrest title={getCourtTitle(player.rating).name} className="h-3.5 w-3.5" />}
      </span>
      {player ? (
        <>
          <span className="truncate text-sm font-semibold tracking-[-0.01em] text-fg">{player.username}</span>
          <span className="shrink-0 font-mono text-xs text-fg-3">{player.rating}</span>
        </>
      ) : (
        <span className="text-sm italic text-fg-3">Open seat</span>
      )}
    </span>
  );
}

function GameList({
  index,
  title,
  games,
  action,
  empty,
}: {
  index: string;
  title: string;
  games: LobbyGame[];
  action: (game: LobbyGame) => { label: string; primary?: boolean };
  empty: string;
}) {
  return (
    <section>
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-[-0.03em] text-fg">{title}</h2>
        <span className="label text-fg-3">
          {index} · {String(games.length).padStart(2, "0")}
        </span>
      </div>
      {games.length === 0 ? (
        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-dashed border-line-strong px-5 py-6">
          <span className="grid h-10 w-10 shrink-0 grid-cols-2 overflow-hidden rounded-lg border border-line" aria-hidden="true">
            <span className="bg-white/[0.06]" />
            <span />
            <span />
            <span className="bg-white/[0.06]" />
          </span>
          <p className="text-sm text-fg-3">{empty}</p>
        </div>
      ) : (
        <ul className="mt-4 overflow-hidden rounded-2xl border border-line bg-panel">
          {games.map((game) => {
            const { label, primary } = action(game);
            return (
              <li
                key={game.id}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-b border-line px-4 py-3.5 transition-colors last:border-0 hover:bg-white/[0.02] sm:grid-cols-[minmax(0,1fr)_8.5rem_auto] sm:px-5"
              >
                <div className="flex min-w-0 flex-col gap-2">
                  <Seat color="w" player={game.white} />
                  <Seat color="b" player={game.black} />
                </div>
                <span className="hidden sm:block">
                  <span className="block font-mono text-xs text-fg-2">{timeControlLabel(game.time_control)}</span>
                  {game.status === "active" ? (
                    <span className="label mt-1.5 flex items-center gap-1.5 text-win">
                      <LiveDot /> Move {Math.floor(game.moves_uci.length / 2) + 1}
                    </span>
                  ) : (
                    <span className="label mt-1.5 block text-fg-3">Waiting</span>
                  )}
                </span>
                <Link href={`/play/${game.id}`} className={button({ variant: primary ? "primary" : "secondary", size: "sm" })}>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default async function LobbyPage() {
  const [session, games] = await Promise.all([getSession(), loadLobby()]);
  const me = session?.userId ?? null;
  const isMine = (g: LobbyGame) => me !== null && (g.white?.id === me || g.black?.id === me);

  const mine = games.filter(isMine);
  const open = games.filter((g) => g.status === "waiting" && !isMine(g));
  const live = games.filter((g) => g.status === "active" && !isMine(g));

  return (
    <main className="flex flex-1 flex-col">
      <div className="relative">
        <div className="checker-field pointer-events-none absolute inset-0 h-[30rem]" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-[84rem] px-5 pb-20 pt-14 lg:px-8 lg:pt-20">
          <header className="max-w-3xl animate-rise">
            <p className="label flex items-center gap-3 text-fg-3">
              <span className="text-signal">The Lists</span>
              <span className="h-px w-8 bg-line-strong" />
              {String(open.length).padStart(2, "0")} open · {String(live.length).padStart(2, "0")} live
            </p>
            <h1 className="mt-5 text-[clamp(2.75rem,6vw,5rem)] font-semibold leading-[0.95] tracking-[-0.045em] text-fg">
              Challenge a <span className="accent text-[1.06em] text-signal">rival.</span>
            </h1>
            <p className="mt-5 max-w-lg text-[1.0625rem] leading-relaxed text-fg-2">
              Every game here is rated. Choose a clock, post the challenge, and send the link to your opponent.
            </p>
          </header>

          <div className="mt-14 grid gap-12 lg:grid-cols-[26rem_minmax(0,1fr)] lg:gap-14">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <Reveal>
                <SpotlightCard className="rounded-[22px] border border-line bg-panel p-6 shadow-[0_40px_80px_-50px_rgb(0_0_0/0.9)] sm:p-7">
                  <div className="mb-6 flex items-center justify-between">
                    <h2 className="text-xl font-semibold tracking-[-0.03em] text-fg">New game</h2>
                    <span className="label text-fg-3">Rated</span>
                  </div>
                  {session ? (
                    <ChallengeForm />
                  ) : (
                    <div>
                      <p className="text-sm leading-relaxed text-fg-2">
                        Members can post rated challenges. Sign in, or join the club in a minute.
                      </p>
                      <div className="mt-6 grid gap-2.5">
                        <Link href="/login?next=/play" className={button({ block: true })}>
                          Sign in to play <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                        </Link>
                        <Link href="/login?mode=register&next=/play" className={button({ variant: "secondary", block: true })}>
                          Join the club
                        </Link>
                      </div>
                    </div>
                  )}
                </SpotlightCard>
              </Reveal>
              <Reveal delay={80}>
                <Link
                  href="/play/local"
                  className="group mt-3 flex items-center justify-between gap-4 rounded-2xl border border-line px-6 py-4 transition-colors hover:border-line-strong hover:bg-white/[0.02]"
                >
                  <span>
                    <span className="block text-sm font-semibold tracking-[-0.01em] text-fg">Local hotseat</span>
                    <span className="mt-0.5 block text-sm text-fg-3">Two players, one board. Unrated.</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-fg-3 transition-[color,transform] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg" strokeWidth={2} />
                </Link>
              </Reveal>
            </div>

            <div className="flex min-w-0 flex-col gap-12">
              {mine.length > 0 && (
                <Reveal>
                  <GameList
                    index="00"
                    title="Your games"
                    games={mine}
                    action={(g) => ({ label: g.status === "waiting" ? "View" : "Resume", primary: true })}
                    empty=""
                  />
                </Reveal>
              )}
              <Reveal delay={60}>
                <GameList
                  index="01"
                  title="Open challenges"
                  games={open}
                  action={() => ({ label: "Accept", primary: true })}
                  empty="No challenges are waiting. Post one and share the link."
                />
              </Reveal>
              <Reveal delay={120}>
                <GameList
                  index="02"
                  title="In progress"
                  games={live}
                  action={() => ({ label: "Watch" })}
                  empty="No games are being played right now."
                />
              </Reveal>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
