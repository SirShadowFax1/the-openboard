import Link from "next/link";
import { ArrowRight, LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { TitleCrest } from "@/components/Heraldry";
import NumberTicker from "@/components/ui/NumberTicker";
import Reveal from "@/components/ui/Reveal";
import type { Profile } from "@/lib/profile";
import { BASE_RATING, kFactor, PROVISIONAL_GAMES } from "@/lib/rating";
import { COURT_TITLES, getCourtTitle, nextCourtTitle } from "@/lib/titles";
import { button, cx } from "@/lib/ui";

export type RecentGame = {
  id: string;
  /** From this member's side. */
  outcome: "win" | "loss" | "draw";
  opponent: string;
  delta: number | null;
  termination: string;
  timeControl: string;
};

const OUTCOME_STYLE: Record<RecentGame["outcome"], [string, string]> = {
  win: ["W", "bg-win/15 text-win"],
  loss: ["L", "bg-danger/15 text-danger"],
  draw: ["D", "bg-white/10 text-fg-2"],
};

/** A player's profile: title, Elo, record, recent games and progress through the titles. */
export default function ProfileView({ profile, recent }: { profile: Profile; recent: RecentGame[] }) {
  const title = getCourtTitle(profile.rating);
  const next = nextCourtTitle(profile.rating);
  const progress = next
    ? Math.min(100, Math.max(0, ((profile.rating - title.minRating) / (next.title.minRating - title.minRating)) * 100))
    : 100;
  const winRate = profile.games_played ? Math.round((profile.wins / profile.games_played) * 100) : null;
  const provisionalLeft = Math.max(0, PROVISIONAL_GAMES - profile.games_played);
  const joined = new Date(profile.created_at).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  const stats: Array<[string, string | number]> = [
    ["Games", profile.games_played],
    ["Wins", profile.wins],
    ["Losses", profile.losses],
    ["Draws", profile.draws],
    ["Win rate", winRate === null ? "—" : `${winRate}%`],
  ];

  return (
    <div className="relative mx-auto w-full max-w-5xl px-5 pb-24 pt-14 lg:pt-20">
      <header className="flex animate-rise flex-col gap-10 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-6">
          <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-[28px] bg-paper text-ink shadow-[0_4px_0_0_#9b9282]">
            <TitleCrest title={title.name} className="h-12 w-12" />
          </span>
          <div className="min-w-0">
            <p className="label flex items-center gap-3 text-fg-3">
              <span className="text-signal">{title.name}</span>
              <span className="h-px w-6 bg-line-strong" />
              since {joined}
            </p>
            <h1 className="mt-3 truncate text-[clamp(2.5rem,6vw,4.25rem)] font-semibold leading-none tracking-[-0.045em] text-fg">
              {profile.username}
            </h1>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="label text-fg-3">Elo</p>
          <p className="mt-2 font-mono text-[4.5rem] font-semibold leading-none tracking-[-0.06em] text-fg">
            <NumberTicker value={profile.rating} from={BASE_RATING} duration={1400} />
          </p>
          <p className="label mt-2 text-fg-3">
            {provisionalLeft > 0 ? `Provisional · K=${kFactor(profile.games_played)}` : `Established · K=${kFactor(profile.games_played)}`}
          </p>
        </div>
      </header>

      {/* The nav has no room for this on phones. */}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link href={`/player/${profile.username}`} className={button({ variant: "secondary", size: "sm" })}>
          Public page
        </Link>
        <form action={signOut} className="sm:hidden">
          <button type="submit" className={button({ variant: "secondary", size: "sm" })}>
            <LogOut className="h-3.5 w-3.5" strokeWidth={2} /> Sign out
          </button>
        </form>
      </div>

      <Reveal className="mt-12">
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <span className="text-fg-2">
            {next ? (
              <>
                <span className="font-mono font-semibold text-fg">{next.pointsNeeded}</span> Elo to{" "}
                <span className="font-semibold text-fg">{next.title.name}</span>
              </>
            ) : (
              "Highest title reached"
            )}
          </span>
          <span className="font-mono text-xs text-fg-3">
            {title.minRating}
            {next ? ` → ${next.title.minRating}` : "+"}
          </span>
        </div>
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          aria-label={next ? `Progress to ${next.title.name}` : "Highest title reached"}
        >
          <div className="h-full rounded-full bg-signal" style={{ width: `${progress}%` }} />
        </div>
      </Reveal>

      <Reveal className="mt-8" delay={60}>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-line bg-panel px-5 py-5">
              <dt className="label text-fg-3">{label}</dt>
              <dd className="mt-3 font-mono text-[2rem] font-semibold leading-none tracking-[-0.04em] text-fg">{value}</dd>
            </div>
          ))}
        </dl>
      </Reveal>

      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Reveal>
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-fg">Recent games</h2>
            <Link href="/play" className={button({ size: "sm" })}>
              Find a game <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-line-strong px-5 py-8 text-sm text-fg-3">
              No rated games yet.
            </p>
          ) : (
            <ul className="mt-4 overflow-hidden rounded-2xl border border-line bg-panel">
              {recent.map((g) => {
                const [letter, style] = OUTCOME_STYLE[g.outcome];
                return (
                  <li key={g.id} className="border-b border-line last:border-0">
                    <Link
                      href={`/play/${g.id}`}
                      className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-white/[0.025]"
                    >
                      <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] font-mono text-sm font-semibold", style)}>
                        {letter}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold tracking-[-0.01em] text-fg">vs {g.opponent}</span>
                        <span className="label mt-0.5 block text-fg-3">
                          {g.termination} · {g.timeControl}
                        </span>
                      </span>
                      {g.delta !== null && (
                        <span
                          className={cx(
                            "font-mono text-sm font-semibold",
                            g.delta > 0 ? "text-win" : g.delta < 0 ? "text-danger" : "text-fg-3",
                          )}
                        >
                          {g.delta > 0 ? `+${g.delta}` : g.delta < 0 ? `−${Math.abs(g.delta)}` : "±0"}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Reveal>

        <Reveal delay={80}>
          <h2 className="text-2xl font-semibold tracking-[-0.03em] text-fg">Titles</h2>
          <ol className="relative mt-5 flex flex-col-reverse gap-1 before:absolute before:bottom-5 before:left-[1.1rem] before:top-5 before:w-px before:bg-line-strong">
            {COURT_TITLES.map((t) => {
              const current = t.name === title.name;
              const reached = profile.rating >= t.minRating;
              return (
                <li
                  key={t.name}
                  aria-current={current ? "true" : undefined}
                  className={cx(
                    "relative flex items-center gap-3 rounded-xl py-2 pl-1 pr-3",
                    current && "bg-signal/[0.08]",
                  )}
                >
                  <span
                    className={cx(
                      "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border",
                      current
                        ? "border-signal bg-signal text-ink"
                        : reached
                          ? "border-line-strong bg-raised text-fg"
                          : "border-line bg-night text-fg-3",
                    )}
                  >
                    <TitleCrest title={t.name} className="h-4 w-4" />
                  </span>
                  <span className={cx("flex-1 text-sm font-semibold tracking-[-0.01em]", current ? "text-fg" : reached ? "text-fg-2" : "text-fg-3")}>
                    {t.name}
                  </span>
                  <span className="font-mono text-xs text-fg-3">{t.minRating}</span>
                </li>
              );
            })}
          </ol>
        </Reveal>
      </div>
    </div>
  );
}
