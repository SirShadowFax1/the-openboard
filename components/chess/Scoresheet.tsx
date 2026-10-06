"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/ui";

type ScoresheetProps = {
  moves: string[];
  pgn: string;
  /** e.g. "1–0", shown beneath the moves once the game is over. */
  result?: string | null;
  resultNote?: string | null;
};

/** The chronicle: the game's moves in numbered pairs, like a tournament scoresheet. */
export default function Scoresheet({ moves, pgn, result, resultNote }: ScoresheetProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [moves.length, result]);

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
  const last = moves.length - 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-smoke">Chronicle</span>
        <button
          type="button"
          onClick={copyPgn}
          disabled={moves.length === 0}
          className="text-xs text-smoke transition-colors hover:text-bone disabled:opacity-40"
        >
          {copied ? "Copied" : "Copy PGN"}
        </button>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {rows.length === 0 ? (
          <p className="px-2 py-8 text-center font-serif text-lg italic text-smoke">The board awaits the first move.</p>
        ) : (
          <ol className="text-sm">
            {rows.map(([number, white, black]) => (
              <li key={number} className="grid grid-cols-[2.5rem_1fr_1fr] items-center">
                <span className="pr-3 text-right text-xs text-smoke tnum">{number}</span>
                <Move san={white} current={(number - 1) * 2 === last} />
                {black ? <Move san={black} current={(number - 1) * 2 + 1 === last} /> : <span />}
              </li>
            ))}
          </ol>
        )}
        {result && (
          <div className="mx-2 mt-4 border-t border-rule pt-4 text-center">
            <p className="font-serif text-2xl text-bone tnum">{result}</p>
            {resultNote && <p className="mt-1 text-xs text-smoke">{resultNote}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function Move({ san, current }: { san: string; current: boolean }) {
  return (
    <span
      className={cx(
        "rounded-[2px] px-2 py-[0.3125rem] tracking-[0.01em]",
        current ? "bg-white/[0.07] font-medium text-bone" : "text-ash",
      )}
    >
      {san}
    </span>
  );
}
