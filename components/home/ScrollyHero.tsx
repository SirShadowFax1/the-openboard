"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import { ArrowRight } from "lucide-react";
import ChessBoardView from "@/components/chess/ChessBoardView";
import Board3D from "@/components/chess/board3d/Board3DLazy";
import { useBoardTheme } from "@/lib/board-theme";
import { useBoardView, type BoardView } from "@/lib/board-view";
import { LiveDot } from "@/components/ui/primitives";
import { IMMORTAL_GAME } from "@/lib/famous-games";
import { button, cx } from "@/lib/ui";

type Chapter = {
  tag: string;
  title: string;
  body: string;
  points?: string[];
  cta?: "start" | "court";
};

const CHAPTERS: Chapter[] = [
  {
    tag: "Rated online chess",
    title: "Rated chess, real opponents",
    body: "Choose a time control and get paired in seconds. Every result updates your Elo, and your title follows your rating.",
    cta: "start",
  },
  {
    tag: "Quick play",
    title: "Paired by rating, in seconds",
    body: "Join the queue for bullet, blitz or rapid. The server matches you with the closest rating that’s waiting.",
    points: ["1+0 · 3+0 · 5+0 · 10+0 · 15+0", "Moves and clocks verified on the server"],
  },
  {
    tag: "Friends",
    title: "Challenge friends directly",
    body: "See who’s online and send a challenge with your time control and colour. They can accept or decline from any page.",
    points: ["Invites arrive in real time", "Rematch in one click, colours reversed"],
  },
  {
    tag: "Titles",
    title: "Eight titles, Peasant to Grand Monarch",
    body: "Your title is set by your Elo and changes the moment a game is scored. The leaderboard reorders live as games finish. New accounts start at 800 as a Squire.",
    cta: "court",
  },
];

/** Every position of the Immortal Game, start to mate. */
function useSnapshots() {
  return useMemo(() => {
    const full = new Chess();
    full.loadPgn(IMMORTAL_GAME.pgn);
    const moves = full.history({ verbose: true });
    const snapshots = [new Chess()];
    for (let i = 0; i < moves.length; i++) {
      const next = new Chess();
      for (const m of moves.slice(0, i + 1)) next.move({ from: m.from, to: m.to, promotion: m.promotion });
      snapshots.push(next);
    }
    return { snapshots, sans: moves.map((m) => m.san) };
  }, []);
}

/** A compact 2D/3D switch for the stage header; the choice is shared with the game room. */
function ViewToggle({ view, onChange }: { view: BoardView; onChange: (view: BoardView) => void }) {
  return (
    <div role="radiogroup" aria-label="Board view" className="flex rounded-md border border-line bg-night p-0.5">
      {(["2d", "3d"] as const).map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={view === v}
          onClick={() => onChange(v)}
          className={cx(
            "rounded-[5px] px-2 py-0.5 font-mono text-[0.6875rem] font-semibold uppercase leading-4 transition-colors",
            view === v ? "bg-raised text-signal shadow-[0_0_0_1px_var(--color-line-strong)]" : "text-fg-3 hover:text-fg",
          )}
        >
          {v}
        </button>
      ))}
    </div>
  );
}

/**
 * The home hero: a pinned stage that replays the Immortal Game as you scroll, while the
 * story beside it moves through four chapters.
 */
export default function ScrollyHero() {
  const ref = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  const { snapshots, sans } = useSnapshots();
  const { view, setView } = useBoardView();
  const { theme } = useBoardTheme();

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const travel = rect.height - window.innerHeight;
      setProgress(travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 0);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  const total = sans.length;
  // A beat of stillness at both ends: the start position, then the mate held on screen.
  const playhead = Math.min(1, Math.max(0, (progress - 0.05) / 0.85));
  const ply = Math.round(playhead * total);
  const chapter = Math.min(CHAPTERS.length - 1, Math.floor(progress * CHAPTERS.length));
  const moveLabel =
    ply === 0 ? "Start" : `${Math.ceil(ply / 2)}.${ply % 2 === 0 ? ".." : ""} ${sans[ply - 1]}`;

  return (
    <section ref={ref} className="relative h-[420vh]" aria-label="The OpenBoard">
      <div className="sticky top-16 flex h-[calc(100dvh-4rem)] items-center overflow-hidden">
        <div className="checker-field pointer-events-none absolute inset-0" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -right-40 top-1/4 h-[36rem] w-[36rem] rounded-full bg-signal/[0.07] blur-3xl"
          aria-hidden="true"
        />

        {/* Section rail */}
        <ol className="absolute left-6 top-1/2 hidden -translate-y-1/2 flex-col gap-5 xl:flex" aria-hidden="true">
          {CHAPTERS.map((c, i) => (
            <li key={c.tag} className="flex items-center gap-3">
              <span
                className={cx(
                  "h-2.5 w-2.5 rounded-full border transition-all duration-500",
                  i === chapter ? "scale-110 border-signal bg-signal" : i < chapter ? "border-fg-3 bg-fg-3" : "border-fg-3",
                )}
              />
              <span className={cx("label transition-colors", i === chapter ? "text-fg" : "text-fg-3")}>0{i + 1}</span>
            </li>
          ))}
        </ol>

        <div className="relative mx-auto grid w-full max-w-[84rem] grid-cols-[minmax(0,1fr)] items-center gap-6 px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-16 lg:px-8 xl:pl-20">
          {/* Story */}
          <div className="relative order-2 min-h-[21.5rem] lg:order-1 lg:min-h-[26rem]">
            {CHAPTERS.map((c, i) => {
              const active = i === chapter;
              const Heading = i === 0 ? "h1" : "h2";
              return (
                <div
                  key={c.tag}
                  inert={!active}
                  aria-hidden={!active}
                  className="absolute inset-x-0 top-0 lg:top-1/2 lg:-translate-y-1/2"
                >
                  <div
                    className={cx(
                      "transition-[opacity,transform,filter] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
                      active ? "opacity-100 blur-0" : "pointer-events-none opacity-0 blur-[6px]",
                    )}
                    style={{ transform: `translateY(${active ? 0 : i < chapter ? -24 : 24}px)` }}
                  >
                    <p className="label flex items-center gap-3 text-fg-3">
                      <span className="text-signal">0{i + 1} / 0{CHAPTERS.length}</span>
                      <span className="h-px w-8 bg-line-strong" />
                      {c.tag}
                    </p>
                    <Heading className="mt-4 max-w-[13em] text-[clamp(2.375rem,5.2vw,4.75rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-balance text-fg lg:mt-5">
                      {c.title}
                    </Heading>
                    <p className="mt-4 max-w-md text-base leading-relaxed text-fg-2 lg:mt-6 lg:text-[1.0625rem]">{c.body}</p>
                    {c.points && (
                      <ul className="mt-5 space-y-2.5 lg:mt-6">
                        {c.points.map((p) => (
                          <li key={p} className="flex items-center gap-3 text-sm text-fg">
                            <span className="h-1.5 w-1.5 rounded-[2px] bg-signal" aria-hidden="true" />
                            {p}
                          </li>
                        ))}
                      </ul>
                    )}
                    {c.cta === "start" && (
                      <div className="mt-7 flex flex-wrap gap-2.5 lg:mt-9 lg:gap-3">
                        <Link href="/play" className={`${button()} sm:h-[3.25rem] sm:px-7 sm:text-[0.9375rem]`}>
                          Play now <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                        </Link>
                        <Link href="/friends" className={`${button({ variant: "secondary" })} sm:h-[3.25rem] sm:px-7 sm:text-[0.9375rem]`}>
                          Add friends
                        </Link>
                      </div>
                    )}
                    {c.cta === "court" && (
                      <div className="mt-7 flex flex-wrap gap-3 lg:mt-9">
                        <Link href="/leaderboard" className={button({ variant: "paper", size: "lg" })}>
                          View rankings <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Stage */}
          <figure className="order-1 mx-auto w-[min(100%,36dvh)] lg:order-2 lg:w-full">
            <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-[0_40px_100px_-40px_rgb(0_0_0/0.9)]">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                <span className="label min-w-0 truncate text-fg-3">
                  {IMMORTAL_GAME.white} — {IMMORTAL_GAME.black} · {IMMORTAL_GAME.place} {IMMORTAL_GAME.year}
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="label flex items-center gap-2 text-fg-2">
                    <LiveDot tone="signal" /> Replay
                  </span>
                  <ViewToggle view={view} onChange={setView} />
                </span>
              </div>
              <div className="p-2.5 sm:p-3">
                {view === "3d" ? (
                  <Board3D id="immortal-game" game={snapshots[ply]} movableColor={null} theme={theme} />
                ) : (
                  <ChessBoardView id="immortal-game" game={snapshots[ply]} movableColor={null} theme={theme} />
                )}
              </div>
              <div className="flex items-center justify-between border-t border-line px-4 py-2.5 font-mono text-xs">
                <span className="text-fg-3">
                  MOVE {String(Math.ceil(ply / 2)).padStart(2, "0")} / {Math.ceil(total / 2)}
                </span>
                <span className={cx("font-semibold", ply === total ? "text-signal" : "text-fg")}>{moveLabel}</span>
              </div>
              <div className="h-[2px] bg-line">
                <div className="h-full bg-signal" style={{ width: `${playhead * 100}%` }} />
              </div>
            </div>
            <figcaption className="label mt-3 hidden text-center text-fg-3 lg:block">
              Scroll to replay the Immortal Game
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
