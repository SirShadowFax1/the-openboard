"use client";

import type { Color, PieceSymbol } from "chess.js";
import { TitleCrest } from "@/components/Heraldry";
import { formatClock } from "@/lib/online";
import type { CourtTitleName } from "@/lib/titles";
import { cx } from "@/lib/ui";
import { PieceIcon } from "./pieces";

type PlayerStripProps = {
  color: Color;
  /** Null for an empty seat. */
  name: string | null;
  title?: CourtTitleName | null;
  rating?: number | null;
  /** Pieces this player has taken (the opponent's colour). */
  taken: PieceSymbol[];
  /** Material lead in pawns; shown when positive. */
  lead: number;
  toMove: boolean;
  isYou?: boolean;
  clock?: { ms: number; totalMs: number; running: boolean } | null;
};

export default function PlayerStrip({ color, name, title, rating, taken, lead, toMove, isYou, clock }: PlayerStripProps) {
  const low = !!clock && clock.ms < 20_000;
  const opponent: Color = color === "w" ? "b" : "w";
  const fraction = clock ? Math.max(0, Math.min(1, clock.ms / clock.totalMs)) : 0;

  return (
    <div className="flex items-center gap-3 py-1 lg:px-4 lg:py-3.5">
      <span
        className={cx(
          "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border",
          color === "w" ? "border-black/10 bg-[#f7f3ea] text-ink" : "border-line-strong bg-[#25272c] text-fg",
        )}
        aria-label={`${color === "w" ? "White" : "Black"}${toMove ? ", to move" : ""}`}
      >
        {title ? (
          <TitleCrest title={title} className="h-[1.125rem] w-[1.125rem]" />
        ) : (
          <span className="font-mono text-[0.6875rem] font-semibold">{color === "w" ? "W" : "B"}</span>
        )}
        {toMove && (
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-panel bg-signal" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2 text-[0.9375rem] font-semibold leading-tight tracking-[-0.01em]">
          <span className={cx("truncate", name ? "text-fg" : "font-normal italic text-fg-3")}>{name ?? "Open seat"}</span>
          {rating !== null && rating !== undefined && (
            <span className="shrink-0 font-mono text-xs font-medium text-fg-3">{rating}</span>
          )}
          {isYou && <span className="label shrink-0 text-signal">You</span>}
        </p>
        <div className="mt-1 flex h-4 items-center gap-2 text-xs text-fg-3">
          {title && <span className="shrink-0">{title}</span>}
          {taken.length > 0 && (
            <span className="flex min-w-0 items-center overflow-hidden" aria-label={`Has taken ${taken.length} pieces`}>
              {taken.map((piece, i) => (
                <PieceIcon key={i} color={opponent} piece={piece} className="-mr-1.5 h-4 w-4" />
              ))}
            </span>
          )}
          {lead > 0 && <span className="ml-1 shrink-0 font-mono text-fg-2">+{lead}</span>}
        </div>
      </div>

      {clock && (
        <div className="shrink-0">
          <div
            className={cx(
              "min-w-[6.25rem] rounded-[10px] px-3 py-1.5 text-right font-mono text-[1.5rem] font-semibold leading-none tracking-[-0.02em] transition-colors duration-200 lg:text-[1.75rem]",
              clock.running
                ? low
                  ? "bg-signal text-white"
                  : "bg-paper text-ink"
                : low
                  ? "bg-raised text-signal"
                  : "bg-raised text-fg-2",
            )}
            role="timer"
            aria-label={`${color === "w" ? "White" : "Black"} clock`}
          >
            {formatClock(clock.ms)}
          </div>
          <div className="mt-1.5 h-[2px] overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div
              className={cx("h-full rounded-full", low ? "bg-signal" : clock.running ? "bg-fg" : "bg-fg-3")}
              style={{ width: `${fraction * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
