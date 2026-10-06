"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { useLive } from "@/components/live/LiveProvider";
import { PieceIcon } from "@/components/chess/pieces";
import { LiveDot } from "@/components/ui/primitives";
import { clockLabel, TIME_CONTROLS, timeControlLabel, type TimeControlSeconds } from "@/lib/online";
import { createClient } from "@/lib/supabase/client";
import { button, cx } from "@/lib/ui";
import { useNow } from "@/lib/use-now";
import { usePreferredClock } from "@/lib/use-preferred-clock";

const STATS_POLL_MS = 5_000;

/** Players waiting in the queue per time control, refreshed while the page is open. */
function useQueueStats(): Record<string, number> {
  const [stats, setStats] = useState<Record<string, number>>({});
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      const { data } = await createClient().rpc("queue_stats");
      if (!cancelled && data && typeof data === "object") setStats(data as Record<string, number>);
    };
    const first = setTimeout(load, 0);
    const id = setInterval(load, STATS_POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  return stats;
}

function formatElapsed(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The searching state: a seal sending out rings, the clock chosen, and the time spent. */
function Searching({ seconds, since, found }: { seconds: number; since: number | null; found: boolean }) {
  const { cancelSearch } = useLive();
  const now = useNow(1000, since !== null);
  return (
    <div className="flex flex-col items-center py-6 text-center sm:py-8" role="status" aria-live="polite">
      <span className="sonar relative flex h-20 w-20 items-center justify-center rounded-full border border-signal/50 bg-signal/[0.08]">
        <PieceIcon color="w" piece="n" className="h-11 w-11" />
      </span>
      <p className={cx("mt-7 text-2xl font-semibold tracking-[-0.03em]", found ? "text-fg" : "shimmer")}>
        {found ? "Opponent found" : "Finding an opponent"}
      </p>
      <p className="mt-2 font-mono text-sm text-fg-2">
        {timeControlLabel(seconds)}
        {since !== null && !found && (
          <>
            {" · "}
            <span className="tabular-nums">{formatElapsed(now === null ? 0 : now - since)}</span>
          </>
        )}
      </p>
      <p className="mt-4 max-w-xs text-sm leading-relaxed text-fg-3">
        {found
          ? "Setting up the board."
          : "Pairing you with the nearest rating in the queue. You can leave this page; we'll bring you to the board."}
      </p>
      {!found && (
        <button type="button" onClick={cancelSearch} className={cx(button({ variant: "secondary" }), "mt-7 min-w-40")}>
          <X className="h-4 w-4" strokeWidth={2} /> Cancel
        </button>
      )}
    </div>
  );
}

/**
 * Quick play: pick a clock, press Play, and the queue pairs you. The search lives in the
 * LiveProvider, so it carries on (with a pill in the nav) if you browse elsewhere.
 */
export default function QuickPlay() {
  const { me, online, queue, queueError, startSearch, currentGameId } = useLive();
  const [preferred, setPreferred] = usePreferredClock();
  const stats = useQueueStats();
  const searching = queue.phase !== "idle";
  const onlineCount = Object.keys(online).length;

  function play() {
    startSearch(preferred);
  }

  return (
    <div
      className={cx(
        "rounded-[24px] border bg-panel p-5 shadow-[0_40px_90px_-50px_rgb(0_0_0/0.95)] transition-colors sm:p-7",
        searching ? "border-beam border-line-strong" : "border-line",
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-[-0.03em] text-fg">Quick play</h2>
        {me && onlineCount > 0 && (
          <span className="label flex items-center gap-2 text-fg-3">
            <LiveDot /> {onlineCount} online
          </span>
        )}
      </div>

      {queue.phase !== "idle" ? (
        <Searching
          seconds={queue.seconds}
          since={queue.phase === "searching" ? queue.since : null}
          found={queue.phase === "found"}
        />
      ) : (
        <>
          <fieldset className="mt-6">
            <legend className="sr-only">Time control</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-2.5">
              {TIME_CONTROLS.map((tc) => {
                const checked = tc.seconds === preferred;
                const waiting = stats[String(tc.seconds)] ?? 0;
                return (
                  <label
                    key={tc.seconds}
                    className={cx(
                      "group relative flex cursor-pointer flex-col items-center rounded-2xl border px-2 pb-3 pt-4 text-center transition-[background-color,border-color,transform,box-shadow] duration-150",
                      "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal",
                      checked
                        ? "border-signal/70 bg-signal/[0.07] shadow-[0_3px_0_0_rgb(163_52_26/0.55)]"
                        : "border-line bg-raised shadow-[0_3px_0_0_#050506] hover:border-line-strong hover:bg-hover",
                      "active:translate-y-[2px] active:shadow-none",
                    )}
                  >
                    <input
                      type="radio"
                      name="time-control"
                      value={tc.seconds}
                      checked={checked}
                      onChange={() => setPreferred(tc.seconds as TimeControlSeconds)}
                      className="sr-only"
                    />
                    <span className="font-mono text-[1.75rem] font-semibold leading-none tracking-[-0.05em] text-fg">
                      {clockLabel(tc.seconds)}
                    </span>
                    <span className={cx("mt-2 text-[0.8125rem] font-medium", checked ? "text-signal" : "text-fg-2")}>
                      {tc.name}
                    </span>
                    <span className="label mt-2 h-3 text-fg-3">{waiting > 0 ? `${waiting} waiting` : ""}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {currentGameId ? (
            <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-signal/40 bg-signal/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2.5 text-sm font-medium text-fg">
                <LiveDot tone="signal" /> You have a game in progress.
              </p>
              <Link href={`/play/${currentGameId}`} className={button({ size: "sm" })}>
                Return to the board <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
              </Link>
            </div>
          ) : me ? (
            <button type="button" onClick={play} className={cx(button({ size: "lg", block: true }), "mt-6 h-14 text-base")}>
              Play {clockLabel(preferred)} <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
            </button>
          ) : (
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              <Link href="/login?next=/play" className={button({ size: "lg", block: true })}>
                Sign in to play <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
              </Link>
              <Link href="/login?mode=register&next=/play" className={button({ variant: "secondary", size: "lg", block: true })}>
                Join the club
              </Link>
            </div>
          )}

          {queueError && (
            <p className="mt-4 rounded-xl border border-signal/30 bg-signal/[0.06] px-3.5 py-2.5 text-sm text-signal" role="alert">
              {queueError}
            </p>
          )}
          <p className="mt-4 text-center text-xs text-fg-3">Every game is rated. You&rsquo;re paired with the closest rating waiting.</p>
        </>
      )}
    </div>
  );
}
