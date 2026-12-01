import { TitleCrest } from "@/components/Heraldry";
import Reveal from "@/components/ui/Reveal";
import { COURT_TITLES } from "@/lib/titles";
import { FIRST_MOVE_SECONDS, TIME_CONTROLS, clockLabel } from "@/lib/online";

/** Position of a rating on the 100 to 2000 scale, in percent. */
const scale = (rating: number) => ((rating - 100) / 1900) * 100;

const CELL = "relative flex flex-col gap-6 px-6 py-8 sm:px-8 sm:py-10";

/**
 * Four facts about how the club works, each with a small diagram. Everything shown here is
 * a rule of the system, not a statistic, so it reads the same on day one as on day one thousand.
 */
export default function StatsBand() {
  return (
    <section className="border-b border-line bg-night" aria-label="How rated play works">
      <Reveal className="mx-auto grid w-full max-w-[84rem] divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className={CELL}>
          <div>
            <p className="font-mono text-[2.75rem] font-semibold leading-none tracking-[-0.05em] text-fg">{TIME_CONTROLS.length}</p>
            <p className="mt-3 text-sm font-semibold text-fg">Time controls</p>
            <p className="mt-1 text-sm leading-relaxed text-fg-2">Bullet, Blitz and Rapid, no increment.</p>
          </div>
          <ul className="mt-auto flex flex-wrap gap-1.5" aria-hidden="true">
            {TIME_CONTROLS.map((t) => (
              <li key={t.seconds} className="rounded-md border border-line bg-white/[0.03] px-2 py-1 font-mono text-[0.6875rem] text-fg-2">
                {clockLabel(t.seconds)}
              </li>
            ))}
          </ul>
        </div>

        <div className={CELL}>
          <div>
            <p className="font-mono text-[2.75rem] font-semibold leading-none tracking-[-0.05em] text-fg">800</p>
            <p className="mt-3 text-sm font-semibold text-fg">Starting Elo</p>
            <p className="mt-1 text-sm leading-relaxed text-fg-2">Floor of 100, no ceiling. K is 40 for your first ten games.</p>
          </div>
          <div className="relative mt-auto h-6" aria-hidden="true">
            <div className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
            {COURT_TITLES.map((t) => (
              <span key={t.name} className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-fg-3" style={{ left: `${scale(t.minRating)}%` }} />
            ))}
            <span
              className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal ring-4 ring-night"
              style={{ left: `${scale(800)}%` }}
            />
          </div>
        </div>

        <div className={CELL}>
          <div>
            <p className="font-mono text-[2.75rem] font-semibold leading-none tracking-[-0.05em] text-fg">
              {FIRST_MOVE_SECONDS}
              <span className="ml-1 text-xl text-fg-3">s</span>
            </p>
            <p className="mt-3 text-sm font-semibold text-fg">To make your first move</p>
            <p className="mt-1 text-sm leading-relaxed text-fg-2">Miss it and the game is aborted, unrated.</p>
          </div>
          <div className="mt-auto h-1 overflow-hidden rounded-full bg-white/[0.07]" aria-hidden="true">
            <div className="h-full origin-left rounded-full bg-signal [animation:drain_6s_linear_infinite]" />
          </div>
        </div>

        <div className={CELL}>
          <div>
            <p className="font-mono text-[2.75rem] font-semibold leading-none tracking-[-0.05em] text-fg">{COURT_TITLES.length}</p>
            <p className="mt-3 text-sm font-semibold text-fg">Titles to earn</p>
            <p className="mt-1 text-sm leading-relaxed text-fg-2">From Peasant to Grand Monarch, set by your current rating.</p>
          </div>
          <ul className="mt-auto flex items-center gap-2 text-fg-3" aria-hidden="true">
            {COURT_TITLES.map((t) => (
              <li key={t.name}>
                <TitleCrest title={t.name} className="h-5 w-5" />
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}
