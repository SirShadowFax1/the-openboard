"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import { LiveDot } from "@/components/ui/primitives";
import { clockLabel, timeControlLabel } from "@/lib/online";
import { cx } from "@/lib/ui";
import { useNow } from "@/lib/use-now";
import { useLive } from "./LiveProvider";

function elapsed(since: number, now: number | null): string {
  const seconds = now === null ? 0 : Math.max(0, Math.floor((now - since) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const CANCEL =
  "flex h-7 w-7 items-center justify-center rounded-full text-fg-2 transition-colors hover:bg-white/[0.08] hover:text-fg";

/**
 * What is happening right now: the search for a game (with the time spent and a way out), or
 * a game in progress on another page. A pill in the nav on wider screens; on phones, where
 * the nav is full, a slim bar beneath it.
 */
export default function LiveStatus({ variant = "pill" }: { variant?: "pill" | "bar" }) {
  const { queue, cancelSearch, currentGameId } = useLive();
  const pathname = usePathname();
  const searching = queue.phase === "searching" || queue.phase === "joining";
  const now = useNow(1000, queue.phase === "searching");
  const bar = variant === "bar";

  if (searching || queue.phase === "found") {
    const label = queue.phase === "found" ? "Opponent found" : "Searching";
    return (
      <div
        className={cx(
          "flex items-center text-[0.8125rem]",
          bar
            ? "h-11 justify-between border-b border-signal/25 bg-[#1a1210] px-4"
            : "h-9 rounded-full border border-signal/40 bg-signal/[0.08] px-1",
        )}
        role="status"
      >
        <Link href="/play" className="flex h-7 min-w-0 items-center gap-2 rounded-full pl-2.5 pr-1.5 font-medium text-fg">
          <span className="sonar relative h-2 w-2 shrink-0 rounded-full bg-signal" aria-hidden="true" />
          <span className={bar ? "truncate" : "hidden xl:inline"}>
            {bar ? `${label} · ${timeControlLabel(queue.seconds)}` : label}
          </span>
          {!bar && <span className="font-mono text-xs text-fg-2">{clockLabel(queue.seconds)}</span>}
          {queue.phase === "searching" && (
            <span className="font-mono text-xs tabular-nums text-fg-3">
              {elapsed(queue.since, now)}
            </span>
          )}
        </Link>
        {searching && (
          <button type="button" onClick={cancelSearch} aria-label="Stop searching" title="Stop searching" className={CANCEL}>
            <X className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        )}
      </div>
    );
  }

  if (currentGameId && pathname !== `/play/${currentGameId}`) {
    return (
      <Link
        href={`/play/${currentGameId}`}
        className={cx(
          "flex items-center gap-2 text-[0.8125rem] font-medium text-fg transition-colors",
          bar
            ? "h-11 justify-between border-b border-signal/25 bg-[#1a1210] px-5"
            : "h-9 rounded-full border border-signal/40 bg-signal/[0.08] px-3.5 hover:bg-signal/[0.14]",
        )}
      >
        <span className="flex items-center gap-2">
          <LiveDot tone="signal" />
          Game in progress
        </span>
        <span className={cx("items-center gap-1 text-fg-2", bar ? "flex" : "hidden xl:flex")}>
          Return {bar && <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />}
        </span>
      </Link>
    );
  }

  return null;
}
