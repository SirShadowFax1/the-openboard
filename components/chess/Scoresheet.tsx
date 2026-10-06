"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { cx } from "@/lib/ui";

type ScoresheetProps = {
  moves: string[];
  pgn: string;
  /** Moves applied to the position on the board. */
  ply: number;
  isLive: boolean;
  onSelect: (ply: number) => void;
  onLive: () => void;
  /** e.g. "1–0", shown beneath the moves once the game is over. */
  result?: string | null;
  resultNote?: string | null;
};

/** The moves in numbered pairs, like a tournament scoresheet. Click a move to see that position. */
export default function Scoresheet({ moves, pgn, ply, isLive, onSelect, onLive, result, resultNote }: ScoresheetProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (isLive) {
      el.scrollTop = el.scrollHeight;
    } else {
      el.querySelector<HTMLElement>("[data-current]")?.scrollIntoView({ block: "nearest" });
    }
  }, [moves.length, result, isLive, ply]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(id);
  }, [copied]);

  async function copyPgn() {
    try {
      await navigator.clipboard.writeText(pgn);
      setCopied(true);
    } catch {
      // Clipboard unavailable (insecure context or permission denied).
    }
  }

  const rows: Array<[number, string, string | undefined]> = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([i / 2 + 1, moves[i], moves[i + 1]]);

  const stepButton = "flex h-7 w-7 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-white/[0.06] hover:text-fg disabled:opacity-30";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between px-4 pb-2 pt-3">
        <span className="label text-fg-3">Moves</span>
        <button
          type="button"
          onClick={copyPgn}
          disabled={moves.length === 0}
          className="label text-fg-3 transition-colors hover:text-fg disabled:opacity-40"
        >
          {copied ? "Copied" : "Copy PGN"}
        </button>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {rows.length === 0 ? (
          <p className="px-2 py-8 text-center text-sm text-fg-3">
            No moves yet. <span className="accent text-base text-fg-2">White begins.</span>
          </p>
        ) : (
          <ol className="font-mono text-[0.8125rem]">
            {rows.map(([number, white, black]) => {
              const whitePly = (number - 1) * 2 + 1;
              return (
                <li key={number} className="grid grid-cols-[2.25rem_1fr_1fr] items-center odd:bg-white/[0.015]">
                  <span className="pr-2.5 text-right text-[0.6875rem] text-fg-3">{number}</span>
                  <Move san={white} current={ply === whitePly} onClick={() => onSelect(whitePly)} />
                  {black ? <Move san={black} current={ply === whitePly + 1} onClick={() => onSelect(whitePly + 1)} /> : <span />}
                </li>
              );
            })}
          </ol>
        )}
        {result && (
          <div className="mx-2 mt-4 border-t border-line pt-4 text-center">
            <p className="font-mono text-xl font-semibold text-fg">{result}</p>
            {resultNote && <p className="label mt-1.5 text-fg-3">{resultNote}</p>}
          </div>
        )}
      </div>
      {moves.length > 0 && (
        <div className="flex items-center justify-between border-t border-line px-3 py-1.5">
          <div className="flex items-center">
            <button type="button" className={stepButton} onClick={() => onSelect(0)} disabled={ply === 0} aria-label="First position">
              <ChevronsLeft className="h-4 w-4" strokeWidth={1.8} />
            </button>
            <button type="button" className={stepButton} onClick={() => onSelect(ply - 1)} disabled={ply === 0} aria-label="Previous move">
              <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
            </button>
            <button type="button" className={stepButton} onClick={() => onSelect(ply + 1)} disabled={isLive} aria-label="Next move">
              <ChevronRight className="h-4 w-4" strokeWidth={1.8} />
            </button>
            <button type="button" className={stepButton} onClick={onLive} disabled={isLive} aria-label="Latest position">
              <ChevronsRight className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>
          {isLive ? (
            <span className="label text-fg-3">Live</span>
          ) : (
            <button type="button" onClick={onLive} className="label rounded-md bg-signal/15 px-2 py-1 text-signal transition-colors hover:bg-signal/25">
              Back to live
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Move({ san, current, onClick }: { san: string; current: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-current={current ? "" : undefined}
      className={cx(
        "rounded-md px-2 py-[0.3125rem] text-left transition-colors",
        current ? "bg-paper font-semibold text-ink" : "text-fg-2 hover:bg-white/[0.05] hover:text-fg",
      )}
    >
      {san}
    </button>
  );
}
