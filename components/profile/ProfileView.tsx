import Link from "next/link";
import { TitleCrest } from "@/components/Heraldry";
import type { Profile } from "@/lib/profile";
import { BASE_RATING, kFactor, PROVISIONAL_GAMES } from "@/lib/rating";
import { COURT_TITLES, getCourtTitle, nextCourtTitle } from "@/lib/titles";
import { button, cx } from "@/lib/ui";

/** A member's standing: title, Elo, record, and their place in the court. */
export default function ProfileView({ profile }: { profile: Profile }) {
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
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-12 lg:py-16">
      <header className="flex animate-rise flex-col gap-10 border-b border-rule pb-12 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-6">
          <TitleCrest title={title.name} className="h-20 w-20 shrink-0 text-brass" />
          <div className="min-w-0">
            <p className="eyebrow">{title.name}</p>
            <h1 className="mt-3 truncate font-serif text-[3.25rem] font-medium leading-none text-bone sm:text-[3.75rem]">
              {profile.username}
            </h1>
            <p className="mt-3 text-sm text-smoke">Member since {joined}</p>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-smoke">Elo</p>
          <p className="mt-2 font-serif text-[4.5rem] font-medium leading-none text-bone tnum">{profile.rating}</p>
        </div>
      </header>

      <section className="mt-10" aria-label="Progress to the next title">
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <span className="text-ash">
            {next ? (
              <>
                <span className="text-bone tnum">{next.pointsNeeded}</span> points to {next.title.name}
              </>
            ) : (
              "The highest seat in the realm"
            )}
          </span>
          <span className="text-xs text-smoke tnum">
            {title.minRating}
            {next ? `–${next.title.minRating}` : "+"}
          </span>
        </div>
        <div
          className="mt-3 h-px bg-rule-strong"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          aria-label={next ? `Progress to ${next.title.name}` : "Highest title reached"}
        >
          <div className="h-px bg-brass" style={{ width: `${progress}%` }} />
        </div>
      </section>

      <dl className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-5">
        {stats.map(([label, value]) => (
          <div key={label} className="bg-night px-5 py-6">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-smoke">{label}</dt>
            <dd className="mt-3 font-serif text-[2.25rem] font-medium leading-none text-bone tnum">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-5 text-sm text-smoke">
        {profile.games_played === 0 ? `No rated games yet. Every member begins at ${BASE_RATING}. ` : ""}
        {provisionalLeft > 0
          ? `Your rating moves quickly (K=${kFactor(profile.games_played)}) for ${provisionalLeft} more rated game${provisionalLeft === 1 ? "" : "s"}.`
          : `Your rating is established (K=${kFactor(profile.games_played)}).`}
      </p>

      <section className="mt-16" aria-labelledby="court-heading">
        <div className="flex items-end justify-between gap-6 border-b border-rule pb-4">
          <h2 id="court-heading" className="font-serif text-[2rem] font-medium leading-none text-bone">
            The court
          </h2>
          <Link href="/play" className={button({ size: "sm" })}>
            Find a game
          </Link>
        </div>
        <ol className="flex flex-col-reverse">
          {COURT_TITLES.map((t) => {
            const current = t.name === title.name;
            return (
              <li
                key={t.name}
                aria-current={current ? "true" : undefined}
                className={cx(
                  "flex items-center gap-4 border-b border-rule py-3.5 pl-3 pr-2",
                  current ? "bg-brass/[0.06] shadow-[inset_2px_0_0_var(--color-brass)]" : "",
                )}
              >
                <TitleCrest title={t.name} className={cx("h-6 w-6 shrink-0", current ? "text-brass-light" : "text-brass/60")} />
                <span className={cx("flex-1 font-serif text-xl", current ? "text-bone" : "text-ash")}>{t.name}</span>
                {current && <span className="text-xs text-brass">Your seat</span>}
                <span className="w-24 text-right text-sm text-smoke tnum">
                  {t.maxRating === null ? `${t.minRating}+` : `${t.minRating}–${t.maxRating}`}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}
