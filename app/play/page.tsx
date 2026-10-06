import type { Metadata } from "next";
import Link from "next/link";
import { Eye, LogIn, Swords, Users } from "lucide-react";
import ChallengeForm from "@/components/online/ChallengeForm";
import TitleCrest from "@/components/TitleCrest";
import { getSession } from "@/lib/profile";
import { timeControlLabel, type GameStatus, type PlayerInfo } from "@/lib/online";
import { createClient } from "@/lib/supabase/server";
import { getCourtTitle } from "@/lib/titles";

export const metadata: Metadata = {
  title: "The Lists · The OpenBoard",
  description: "Issue a challenge, accept an open duel, or watch a battle in progress.",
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

function PlayerName({ player }: { player: PlayerInfo | null }) {
  if (!player) return <span className="text-parchment/50 italic">empty seat</span>;
  const title = getCourtTitle(player.rating).name;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <TitleCrest title={title} className="h-3.5 w-3.5 shrink-0 text-gold" />
      <span className="truncate font-semibold text-parchment-light">{player.username}</span>
      <span className="text-sm text-gold-light tabular-nums">{player.rating}</span>
    </span>
  );
}

function GameRowItem({ game, cta, primary = false }: { game: LobbyGame; cta: string; primary?: boolean }) {
  return (
    <li className="flex items-center gap-3 rounded-md border border-gold/20 bg-white/[0.03] px-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
        <PlayerName player={game.white} />
        <span className="hidden text-gold/50 sm:inline">vs</span>
        <PlayerName player={game.black} />
      </div>
      <span className="hidden shrink-0 text-sm text-parchment/60 md:inline">
        {timeControlLabel(game.time_control)}
        {game.status === "active" && ` · move ${Math.floor(game.moves_uci.length / 2) + 1}`}
      </span>
      <Link
        href={`/play/${game.id}`}
        className={`shrink-0 rounded-md border px-3 py-1.5 font-display text-sm font-bold transition ${
          primary
            ? "border-gold bg-walnut text-gold-light hover:bg-walnut-dark"
            : "border-gold/40 text-parchment hover:border-gold hover:text-gold-light"
        }`}
      >
        {cta}
      </Link>
    </li>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: typeof Swords; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 font-display text-sm font-bold tracking-[0.2em] text-gold-light uppercase">
        <Icon className="h-4 w-4" aria-hidden="true" /> {title}
      </h2>
      {children}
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
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-10 lg:flex-row lg:items-start">
      <div className="lg:w-[26rem] lg:shrink-0">
        <p className="font-display text-xs tracking-[0.4em] text-parchment/60 uppercase">The Lists</p>
        <h1 className="mt-1 font-display text-4xl font-black">
          <span className="gold-text">Challenge a Rival</span>
        </h1>
        <p className="mt-2 text-lg text-parchment/80 italic">
          Every duel is rated. Win to climb the court; lose and the court remembers.
        </p>

        <div className="parchment relative mt-6 rounded-md border-2 border-gold/60 px-5 py-6">
          <div className="pointer-events-none absolute inset-1.5 rounded-sm border border-walnut/30" />
          <div className="relative">
            {session ? (
              <ChallengeForm />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center">
                <p className="text-lg text-ink-soft">Only sworn members of the court may issue challenges.</p>
                <Link
                  href="/login?next=/play"
                  className="inline-flex items-center gap-2 rounded-md border-2 border-gold bg-walnut px-5 py-2.5 font-display text-sm font-bold text-gold-light shadow hover:bg-walnut-dark"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" /> Sign In to Challenge
                </Link>
              </div>
            )}
          </div>
        </div>

        <Link
          href="/play/local"
          className="mt-4 flex items-center justify-between rounded-md border border-gold/25 bg-white/[0.03] px-4 py-3 transition hover:border-gold/60"
        >
          <span>
            <span className="block font-display text-sm font-bold text-parchment-light">Local Hotseat</span>
            <span className="text-parchment/70">Two players, one board, no rating at stake.</span>
          </span>
          <Users className="h-5 w-5 text-gold" aria-hidden="true" />
        </Link>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-8">
        {mine.length > 0 && (
          <Section title="Your Battles" icon={Swords}>
            <ul className="flex flex-col gap-2">
              {mine.map((g) => (
                <GameRowItem key={g.id} game={g} cta={g.status === "waiting" ? "View" : "Resume"} primary />
              ))}
            </ul>
          </Section>
        )}

        <Section title="Open Challenges" icon={Swords}>
          {open.length ? (
            <ul className="flex flex-col gap-2">
              {open.map((g) => (
                <GameRowItem key={g.id} game={g} cta="Accept" primary />
              ))}
            </ul>
          ) : (
            <p className="rounded-md border border-dashed border-gold/25 px-4 py-6 text-center text-parchment/60 italic">
              No challenges hang upon the board. Issue one and share its link.
            </p>
          )}
        </Section>

        <Section title="Battles in Progress" icon={Eye}>
          {live.length ? (
            <ul className="flex flex-col gap-2">
              {live.map((g) => (
                <GameRowItem key={g.id} game={g} cta="Watch" />
              ))}
            </ul>
          ) : (
            <p className="rounded-md border border-dashed border-gold/25 px-4 py-6 text-center text-parchment/60 italic">
              The lists are quiet. No battles are being fought.
            </p>
          )}
        </Section>
      </div>
    </main>
  );
}
