import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { TitleCrest } from "@/components/Heraldry";
import NumberTicker from "@/components/ui/NumberTicker";
import Reveal from "@/components/ui/Reveal";
import SpotlightCard from "@/components/ui/SpotlightCard";
import { LiveDot } from "@/components/ui/primitives";
import { COURT_TITLES, getCourtTitle } from "@/lib/titles";
import { cx } from "@/lib/ui";
import ClockDemo from "./ClockDemo";

export type ClubStats = {
  top: Array<{ id: string; username: string; rating: number }>;
  members: number;
  live: number;
};

const CARD = "h-full rounded-[22px] border border-paper-line bg-paper-2 p-6 sm:p-7";
const SPOT = "rgb(240 90 53 / 0.1)";

function CardHead({ tag, title, accent }: { tag: string; title: string; accent: string }) {
  return (
    <>
      <p className="label text-ink-2">{tag}</p>
      <h3 className="mt-3 text-[1.625rem] font-semibold leading-[1.05] tracking-[-0.035em] text-ink">
        {title} <span className="accent text-[1.08em]">{accent}</span>
      </h3>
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
        <Reveal className="max-w-2xl">
          <p className="label text-ink-2">The club, engineered</p>
          <h2 className="mt-4 text-[clamp(2.5rem,5vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.045em]">
            Everything a serious game <span className="accent text-[1.06em] text-signal">deserves.</span>
          </h2>
        </Reveal>

        <div className="mt-14 grid gap-4 lg:grid-cols-6">
          <Reveal className="lg:col-span-4">
            <SpotlightCard spot={SPOT} className={CARD}>
              <div className="grid gap-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:items-end">
                <div>
                  <CardHead tag="01 · Live clocks" title="Kept by the" accent="house." />
                  <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-2">
                    Time runs on the server. Your browser only shows it, so a slow connection never costs you a second.
                  </p>
                </div>
                <ClockDemo />
              </div>
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-2" delay={80}>
            <SpotlightCard spot={SPOT} className={CARD}>
              <CardHead tag="02 · Elo" title="Settled" accent="instantly." />
              <p className="mt-6 font-mono text-[3.25rem] font-semibold leading-none tracking-[-0.05em]">
                <NumberTicker value={1042} from={800} duration={1800} />
              </p>
              <p className="mt-3 flex items-center gap-2 font-mono text-xs text-ink-2">
                <span className="rounded-md bg-ink px-1.5 py-0.5 text-paper">+24</span> after a win against a Knight
              </p>
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-2">
            <SpotlightCard spot={SPOT} className={CARD}>
              <CardHead tag="03 · Referee" title="Every move" accent="checked." />
              <ul className="mt-6 space-y-1.5 font-mono text-[0.75rem]">
                {REFEREE_LOG.map(([uci, verdict, ok], i) => (
                  <li key={i} className="flex items-center gap-3 rounded-lg bg-paper px-3 py-2">
                    <span className={cx("h-1.5 w-1.5 rounded-full", ok ? "bg-[#2f8a5b]" : "bg-signal")} />
                    <span className="text-ink">{uci}</span>
                    <span className="min-w-0 truncate text-ink-2">{verdict}</span>
                  </li>
                ))}
              </ul>
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-4" delay={80}>
            <SpotlightCard spot={SPOT} className={CARD}>
              <CardHead tag="04 · Court titles" title="Eight ranks, one" accent="court." />
              <ul className="mt-7 grid grid-cols-4 gap-2 sm:grid-cols-8">
                {COURT_TITLES.map((t) => (
                  <li
                    key={t.name}
                    className="group flex flex-col items-center gap-2 rounded-xl border border-paper-line bg-paper px-1 py-3 transition-transform duration-300 hover:-translate-y-1"
                  >
                    <TitleCrest title={t.name} className="h-7 w-7 text-ink transition-colors group-hover:text-signal" />
                    <span className="text-center text-[0.6875rem] font-semibold leading-tight">{t.name}</span>
                    <span className="font-mono text-[0.625rem] text-ink-2">{t.minRating}</span>
                  </li>
                ))}
              </ul>
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-3">
            <SpotlightCard spot={SPOT} className={CARD}>
              <div className="flex items-start justify-between gap-4">
                <CardHead tag="05 · Standings" title="The Royal" accent="Court." />
                <Link href="/leaderboard" className="rounded-full border border-paper-line p-2 transition-colors hover:bg-paper" aria-label="Open the leaderboard">
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                </Link>
              </div>
              {stats.top.length === 0 ? (
                <p className="mt-6 text-sm text-ink-2">The court has yet to convene. The first rated game takes the first seat.</p>
              ) : (
                <ol className="mt-6 space-y-2">
                  {stats.top.map((p, i) => (
                    <li key={p.id} className="flex items-center gap-3 rounded-xl bg-paper px-3 py-2.5">
                      <span className="w-5 font-mono text-xs text-ink-2">0{i + 1}</span>
                      <TitleCrest title={getCourtTitle(p.rating).name} className="h-5 w-5 text-ink" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.username}</span>
                      <span className="font-mono text-sm font-semibold">{p.rating}</span>
                    </li>
                  ))}
                </ol>
              )}
            </SpotlightCard>
          </Reveal>

          <Reveal className="lg:col-span-3" delay={80}>
            <SpotlightCard spot={SPOT} className={cx(CARD, "flex flex-col")}>
              <CardHead tag="06 · The lists" title="Watch it" accent="live." />
              <div className="mt-6 flex flex-1 items-end justify-between gap-6">
                <div>
                  <p className="flex items-center gap-2.5 font-mono text-[3.25rem] font-semibold leading-none tracking-[-0.05em]">
                    <NumberTicker value={stats.live} from={0} />
                  </p>
                  <p className="mt-2 flex items-center gap-2 text-sm text-ink-2">
                    <LiveDot /> {stats.live === 1 ? "game" : "games"} in progress · {stats.members} members
                  </p>
                </div>
                <Link
                  href="/play"
                  className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-ink px-4 text-sm font-semibold text-paper shadow-[0_3px_0_0_#000] transition-[transform,box-shadow] duration-[90ms] active:translate-y-[3px] active:shadow-none"
                >
                  Open the lists <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                </Link>
              </div>
            </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
