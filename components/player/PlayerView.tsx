import Link from "next/link";
import { TitleCrest } from "@/components/Heraldry";
import NumberTicker from "@/components/ui/NumberTicker";
import Reveal from "@/components/ui/Reveal";
import { describeEnding, type Ending } from "@/lib/chess";
import { timeControlLabel } from "@/lib/online";
import {
  formatDelta,
  opponentOf,
  outcomeFor,
  type BoardRow,
  type HeadToHead,
  type Outcome,
  type PlayerGame,
  type RatingPoint,
} from "@/lib/player";
import { BASE_RATING } from "@/lib/rating";
import { getCourtTitle } from "@/lib/titles";
import { cx } from "@/lib/ui";
import PlayerActions from "./PlayerActions";
import RatingChart from "./RatingChart";

const OUTCOME_STYLE: Record<Outcome, [string, string]> = {
  win: ["W", "bg-win/15 text-win"],
  loss: ["L", "bg-danger/15 text-danger"],
  draw: ["D", "bg-white/10 text-fg-2"],
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-line bg-panel px-4 py-4">
      <dt className="label text-fg-3">{label}</dt>
      <dd className="mt-2.5 font-mono text-[1.75rem] font-semibold leading-none tracking-[-0.04em] text-fg">{value}</dd>
    </div>
  );
}

/** A public player page: identity, Elo, rank, rating history, recent games and head-to-head. */
export default function PlayerView({
  profile,
  createdAt,
  rank,
  recent,
  series,
  headToHead,
  viewerName,
}: {
  profile: BoardRow;
  createdAt: string;
  rank: number;
  /** Newest first, at most 20. */
  recent: PlayerGame[];
  series: RatingPoint[];
  headToHead: HeadToHead | null;
  viewerName: string | null;
}) {
  const title = getCourtTitle(profile.rating);
  const winRate = profile.games_played ? Math.round((profile.wins / profile.games_played) * 100) : null;
  const joined = new Date(createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  return (
    <div className="relative mx-auto w-full max-w-5xl px-5 pb-24 pt-14 lg:pt-20">
      <header className="flex animate-rise flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-center gap-5 sm:gap-6">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[24px] bg-paper text-ink shadow-[0_4px_0_0_#9b9282] sm:h-24 sm:w-24 sm:rounded-[28px]">
            <TitleCrest title={title.name} className="h-10 w-10 sm:h-12 sm:w-12" />
          </span>
          <div className="min-w-0">
            <p className="label flex flex-wrap items-center gap-x-3 gap-y-1 text-fg-3">
              <span className="text-signal">{title.name}</span>
              <span className="hidden h-px w-6 bg-line-strong sm:block" />
              Member since {joined}
            </p>
            <h1 className="mt-3 truncate text-[clamp(2.25rem,6vw,4.25rem)] font-semibold leading-none tracking-[-0.045em] text-fg">
              {profile.username}
            </h1>
          </div>
        </div>
        <div className="flex items-end justify-between gap-8 sm:block sm:text-right">
          <div>
            <p className="label text-fg-3">Elo</p>
            <p className="mt-2 font-mono text-[3.5rem] font-semibold leading-none tracking-[-0.06em] text-fg sm:text-[4.5rem]">
              <NumberTicker value={profile.rating} from={BASE_RATING} duration={1400} />
            </p>
          </div>
          <p className="label text-fg-3 sm:mt-2">Rank #{rank}</p>
        </div>
      </header>

      <div className="mt-8">
        <PlayerActions player={{ id: profile.id, username: profile.username, rating: profile.rating }} />
      </div>

      <Reveal className="mt-10">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="Games" value={profile.games_played} />
          <Stat label="Wins" value={profile.wins} />
          <Stat label="Losses" value={profile.losses} />
          <Stat label="Draws" value={profile.draws} />
          <Stat label="Win rate" value={winRate === null ? "—" : `${winRate}%`} />
        </dl>
      </Reveal>

      {headToHead && viewerName && (
        <Reveal className="mt-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl border border-line bg-panel px-5 py-4">
            <span className="label text-signal">Head to head</span>
            <span className="text-sm text-fg-2">
              {viewerName} vs {profile.username}
            </span>
            <span className="ml-auto font-mono text-sm font-semibold text-fg">
              {headToHead.losses}W · {headToHead.wins}L · {headToHead.draws}D
            </span>
          </div>
        </Reveal>
      )}

      {series.length > 1 && (
        <Reveal className="mt-14">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-fg">Rating history</h2>
            <p className="label text-fg-3">{series.length - 1} games</p>
          </div>
          <div className="mt-4 rounded-2xl border border-line bg-panel p-3 sm:p-4">
            <RatingChart points={series} />
          </div>
        </Reveal>
      )}

      {recent.length > 0 && (
        <Reveal className="mt-14">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] text-fg">Recent games</h2>
          <ul className="mt-4 overflow-hidden rounded-2xl border border-line bg-panel">
            {recent.map((g) => {
              const outcome = outcomeFor(g, profile.id);
              const [letter, style] = OUTCOME_STYLE[outcome];
              const opponent = opponentOf(g, profile.id);
              const delta = g.white_id === profile.id ? g.white_elo_delta : g.black_elo_delta;
              const ending = describeEnding(g.termination as Ending, null).label;
              return (
                <li key={g.id} className="relative border-b border-line transition-colors last:border-0 hover:bg-white/[0.025]">
                  <div className="flex items-center gap-3 px-4 py-3.5 sm:gap-4">
                    <span
                      className={cx(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] font-mono text-sm font-semibold",
                        style,
                      )}
                    >
                      {letter}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold tracking-[-0.01em] text-fg">
                        vs{" "}
                        {opponent.id ? (
                          <Link href={`/player/${opponent.username}`} className="relative z-10 hover:underline">
                            {opponent.username}
                          </Link>
                        ) : (
                          opponent.username
                        )}
                      </span>
                      <span className="label mt-0.5 block truncate text-fg-3">
                        {ending} · {timeControlLabel(g.time_control)}
                        {g.ended_at && ` · ${new Date(g.ended_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
                      </span>
                    </span>
                    {delta !== null && (
                      <span
                        className={cx(
                          "font-mono text-sm font-semibold",
                          delta > 0 ? "text-win" : delta < 0 ? "text-danger" : "text-fg-3",
                        )}
                      >
                        {formatDelta(delta)}
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/play/${g.id}`}
                    className="absolute inset-0 rounded-[inherit]"
                    aria-label={`Replay game against ${opponent.username}`}
                  />
                </li>
              );
            })}
          </ul>
        </Reveal>
      )}
    </div>
  );
}
