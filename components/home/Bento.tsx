import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { TitleCrest } from "@/components/Heraldry";
import NumberTicker from "@/components/ui/NumberTicker";
import Reveal from "@/components/ui/Reveal";
import SpotlightCard from "@/components/ui/SpotlightCard";
import { LiveDot } from "@/components/ui/primitives";
import { TIME_CONTROLS, clockLabel } from "@/lib/online";
import { COURT_TITLES, getCourtTitle } from "@/lib/titles";
import { cx } from "@/lib/ui";
import ClockDemo from "./ClockDemo";

export type ClubStats = {
  top: Array<{ id: string; username: string; rating: number }>;
  members: number;
  live: number;
};

const CARD =
  "h-full rounded-[22px] border border-paper-line bg-paper-2 p-6 transition-[box-shadow,transform] duration-300 hover:shadow-[0_18px_40px_-24px_rgb(18_19_22/0.35)] sm:p-7";
const SPOT = "rgb(227 181 91 / 0.16)";

function CardHead({ tag, title }: { tag: string; title: string }) {
  return (
    <>
      <p className="label text-ink-2">{tag}</p>
      <h3 className="mt-3 text-[1.625rem] font-semibold leading-[1.08] tracking-[-0.035em] text-balance text-ink">{title}</h3>
    </>
  );
}

const REFEREE_LOG: Array<[string, string, boolean]> = [
  ["e2e5", "That move is not legal.", false],
  ["e2e4", "Accepted · 1. e4", true],
  ["e2e4", "The board has changed.", false],
  ["g8f6", "Accepted · 1... Nf6", true],
];

/** The paper section of the home page: what the club does, in six cards. */
export default function Bento({ stats }: { stats: ClubStats }) {
  return (
    <section className="bg-paper text-ink">
      <div className="mx-auto w-full max-w-[84rem] px-5 py-24 lg:px-8 lg:py-32">
        <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="label flex items-center gap-3 text-ink-2">
              <span className="h-px w-8 bg-signal-deep" aria-hidden="true" />
              Fair play
            </p>
            <h2 className="mt-4 text-[clamp(2.5rem,5vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-balance">
              The server runs every game
            </h2>
          </div>
          <p className="max-w-sm text-[1.0625rem] leading-relaxed text-ink-2">
            Moves, clocks and ratings are decided in the database, not in either player&rsquo;s browser. Nobody can edit a result.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-4 lg:grid-cols-6">
          <Reveal className="lg:col-span-4">
            <SpotlightCard spot={SPOT} glow className={CARD}>
              <div className="grid gap-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:items-end">
                <div>
                  <CardHead tag="01 · Clocks" title="Clocks run on the server" />
                  <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-2">
                    Your browser displays the clock. The server keeps it, and rules on every timeout.
                  </p>
                </div>
                <ClockDemo />
              </div>
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-2" delay={80}>
            <SpotlightCard spot={SPOT} glow className={CARD}>
              <CardHead tag="02 · Elo" title="Rated the moment it ends" />
              <p className="mt-6 font-mono text-[3.25rem] font-semibold leading-none tracking-[-0.05em]">
                <NumberTicker value={1042} from={800} duration={1800} />
              </p>
              <p className="mt-3 flex items-center gap-2 font-mono text-xs text-ink-2">
                <span className="rounded-md bg-ink px-1.5 py-0.5 text-paper">+24</span> after a win against a Knight
              </p>
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-2">
            <SpotlightCard spot={SPOT} glow className={CARD}>
              <CardHead tag="03 · Moves" title="Every move validated" />
              <ul className="mt-6 space-y-1.5 font-mono text-[0.75rem]">
                {REFEREE_LOG.map(([uci, verdict, ok], i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 rounded-lg bg-paper px-3 py-2 transition-transform duration-300 hover:translate-x-1"
                  >
                    <span className={cx("h-1.5 w-1.5 shrink-0 rounded-full", ok ? "bg-[#2f8a5b]" : "bg-danger")} />
                    <span className="sr-only">{ok ? "Accepted" : "Rejected"}</span>
                    <span className="text-ink">{uci}</span>
                    <span className="min-w-0 truncate text-ink-2">{verdict}</span>
                  </li>
                ))}
              </ul>
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-4" delay={80}>
            <SpotlightCard spot={SPOT} glow className={CARD}>
              <CardHead tag="04 · Titles" title="Eight titles, set by Elo" />
              <ul className="mt-7 grid grid-cols-4 gap-2 sm:grid-cols-8">
                {COURT_TITLES.map((t) => (
                  <li
                    key={t.name}
                    className={cx(
                      "group flex flex-col items-center gap-2 rounded-xl border bg-paper px-1 py-3 transition-transform duration-300 hover:-translate-y-1",
                      t.name === "Squire" ? "border-signal-deep" : "border-paper-line",
                    )}
                  >
                    <TitleCrest title={t.name} className="h-7 w-7 text-ink transition-colors group-hover:text-signal-deep" />
                    <span className="text-center text-[0.6875rem] font-semibold leading-tight">{t.name}</span>
                    <span className="font-mono text-[0.625rem] text-ink-2">{t.minRating}</span>
                  </li>
                ))}
              </ul>
              <p className="label mt-5 flex items-center gap-2 text-ink-2">
                <span className="h-1.5 w-1.5 rounded-full bg-signal-deep" aria-hidden="true" />
                New accounts start at 800, as a Squire
              </p>
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-3">
            <SpotlightCard spot={SPOT} glow className={CARD}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardHead tag="05 · Leaderboard" title="Live rankings" />
                </div>
                <Link href="/leaderboard" className="rounded-full border border-paper-line p-2 transition-colors hover:bg-paper" aria-label="View the leaderboard">
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                </Link>
              </div>
              {stats.top.length === 0 ? (
                <div className="mt-6">
                  <ol className="space-y-2" aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <li key={i} className="flex items-center gap-3 rounded-xl border border-dashed border-paper-line px-3 py-2.5">
                        <span className="w-5 font-mono text-xs text-ink-2/60">0{i + 1}</span>
                        <span className="h-5 w-5 rounded-md bg-paper-3/60" />
                        <span className="h-2 w-24 rounded-full bg-paper-3/60" />
                      </li>
                    ))}
                  </ol>
                  <p className="mt-4 text-sm text-ink-2">No rated games yet. The first result takes the top spot.</p>
                </div>
              ) : (
                <ol className="mt-6 space-y-2">
                  {stats.top.map((p, i) => (
                    <li key={p.id} className="flex items-center gap-3 rounded-xl bg-paper px-3 py-2.5">
                      <span className="w-5 font-mono text-xs text-ink-2">0{i + 1}</span>
                      <TitleCrest title={getCourtTitle(p.rating).name} className="h-5 w-5 text-ink" />
                      <Link href={`/player/${p.username}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline">{p.username}</Link>
                      <span className="font-mono text-sm font-semibold">{p.rating}</span>
                    </li>
                  ))}
                </ol>
              )}
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-3" delay={80}>
            <SpotlightCard spot={SPOT} glow className={cx(CARD, "flex flex-col")}>
              <CardHead tag="06 · Quick play" title="Paired in seconds" />
              <div className="mt-6 flex flex-1 items-end justify-between gap-6">
                {stats.members > 0 ? (
                  <div>
                    <p className="flex items-center gap-2.5 font-mono text-[3.25rem] font-semibold leading-none tracking-[-0.05em]">
                      <NumberTicker value={stats.live} from={0} />
                    </p>
                    <p className="mt-2 flex items-center gap-2 text-sm text-ink-2">
                      <LiveDot /> {stats.live === 1 ? "game" : "games"} in progress · {stats.members} {stats.members === 1 ? "player" : "players"}
                    </p>
                  </div>
                ) : (
                  <div>
                    <ul className="flex flex-wrap gap-1.5" aria-label="Time controls">
                      {TIME_CONTROLS.map((t) => (
                        <li key={t.seconds} className="rounded-md border border-paper-line bg-paper px-2 py-1 font-mono text-xs">
                          {clockLabel(t.seconds)}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 max-w-[16rem] text-sm leading-relaxed text-ink-2">
                      Pick a clock and you are matched with the closest rating waiting.
                    </p>
                  </div>
                )}
                <Link
                  href="/play"
                  className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-ink px-4 text-sm font-semibold text-paper shadow-[0_3px_0_0_#000] transition-[transform,box-shadow] duration-[90ms] active:translate-y-[3px] active:shadow-none"
                >
                  Find a game <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                </Link>
              </div>
            </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
