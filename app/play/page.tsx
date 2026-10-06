import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TitleCrest } from "@/components/Heraldry";
import ChallengeForm from "@/components/online/ChallengeForm";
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
          "h-2 w-2 shrink-0 rounded-full",
          color === "w" ? "bg-[#f2ebdd]" : "bg-[#221c17] ring-1 ring-inset ring-bone/35",
        )}
        aria-hidden="true"
      />
      {player ? (
        <>
          <TitleCrest title={getCourtTitle(player.rating).name} className="h-3.5 w-3.5 shrink-0 text-brass" />
          <span className="truncate text-sm font-medium text-bone">{player.username}</span>
          <span className="shrink-0 text-xs text-smoke tnum">{player.rating}</span>
        </>
      ) : (
        <span className="text-sm italic text-smoke">Open seat</span>
      )}
    </span>
  );
}

function GameList({
  title,
  games,
  action,
  empty,
}: {
  title: string;
  games: LobbyGame[];
  action: (game: LobbyGame) => { label: string; primary?: boolean };
  empty: string;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between border-b border-rule pb-3">
        <h2 className="font-serif text-[1.75rem] font-medium leading-none text-bone">{title}</h2>
        <span className="text-xs text-smoke tnum">{games.length || ""}</span>
      </div>
      {games.length === 0 ? (
        <p className="py-8 font-serif text-lg italic text-smoke">{empty}</p>
      ) : (
        <ul>
          {games.map((game) => {
            const { label, primary } = action(game);
            return (
              <li
                key={game.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-b border-rule py-4 sm:grid-cols-[minmax(0,1fr)_9rem_auto]"
              >
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Seat color="w" player={game.white} />
                  <Seat color="b" player={game.black} />
                </div>
                <span className="hidden text-sm text-ash tnum sm:block">
                  {timeControlLabel(game.time_control)}
                  {game.status === "active" && (
                    <span className="block text-xs text-smoke">Move {Math.floor(game.moves_uci.length / 2) + 1}</span>
                  )}
                </span>
                <Link
                  href={`/play/${game.id}`}
                  className={button({ variant: primary ? "primary" : "secondary", size: "sm" })}
                >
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
    <main className="mx-auto w-full max-w-[90rem] flex-1 px-5 py-12 lg:px-10 lg:py-16">
      <header className="max-w-2xl animate-rise">
        <p className="eyebrow">The Lists</p>
        <h1 className="mt-4 font-serif text-[3.25rem] font-medium leading-[1] tracking-[-0.01em] text-bone sm:text-[4rem]">
          Challenge a rival
        </h1>
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-ash">
          Every game here is rated. Choose a clock, post the challenge, and send the link to your opponent.
        </p>
      </header>

      <div className="mt-14 grid gap-14 lg:grid-cols-[25rem_minmax(0,1fr)] lg:gap-20">
        <div>
          <section className="rounded-md border border-rule bg-panel p-6 sm:p-8" aria-labelledby="new-game">
            <h2 id="new-game" className="font-serif text-[1.75rem] font-medium leading-none text-bone">
              New game
            </h2>
            {session ? (
              <ChallengeForm />
            ) : (
              <div className="mt-5">
                <p className="text-sm leading-relaxed text-ash">Members can post rated challenges. Sign in, or join the club in a minute.</p>
                <div className="mt-6 grid gap-2">
                  <Link href="/login?next=/play" className={button({ block: true })}>
                    Sign in to play
                  </Link>
                  <Link href="/login?mode=register&next=/play" className={button({ variant: "secondary", block: true })}>
                    Join the club
                  </Link>
                </div>
              </div>
            )}
          </section>

          <Link
            href="/play/local"
            className="group mt-3 flex items-center justify-between gap-4 rounded-md border border-rule px-6 py-5 transition-colors hover:border-rule-strong sm:px-8"
          >
            <span>
              <span className="block text-sm font-medium text-bone">Local hotseat</span>
              <span className="mt-0.5 block text-sm text-smoke">Two players, one board. Unrated.</span>
            </span>
            <ArrowRight className="h-4 w-4 text-smoke transition-colors group-hover:text-bone" strokeWidth={1.6} />
          </Link>
        </div>

        <div className="flex min-w-0 flex-col gap-14">
          {mine.length > 0 && (
            <GameList
              title="Your games"
              games={mine}
              action={(g) => ({ label: g.status === "waiting" ? "View" : "Resume", primary: true })}
              empty=""
            />
          )}
          <GameList
            title="Open challenges"
            games={open}
            action={() => ({ label: "Accept", primary: true })}
            empty="No challenges are waiting. Post one and share the link."
          />
          <GameList
            title="In progress"
            games={live}
            action={() => ({ label: "Watch" })}
            empty="No games are being played right now."
          />
        </div>
      </div>
    </main>
  );
}
