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
  clock?: { ms: number; running: boolean } | null;
};

export default function PlayerStrip({ color, name, title, rating, taken, lead, toMove, isYou, clock }: PlayerStripProps) {
  const low = !!clock && clock.ms < 20_000;
  const opponent: Color = color === "w" ? "b" : "w";

  return (
    <div className="flex items-center gap-3 py-1 lg:px-5 lg:py-4">
      <span
        className={cx(
          "h-3 w-3 shrink-0 rounded-full",
          color === "w" ? "bg-[#f2ebdd]" : "bg-[#221c17] ring-1 ring-inset ring-bone/30",
          toMove && "outline outline-1 outline-offset-2 outline-brass",
        )}
        aria-label={`${color === "w" ? "White" : "Black"}${toMove ? ", to move" : ""}`}
      />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[0.9375rem] font-medium leading-tight text-bone">
          {title && <TitleCrest title={title} className="h-4 w-4 shrink-0 text-brass" />}
          <span className={cx("truncate", !name && "font-normal italic text-smoke")}>{name ?? "Open seat"}</span>
          {isYou && <span className="shrink-0 text-xs font-normal text-smoke">you</span>}
        </p>
        <div className="mt-1 flex h-4 items-center gap-2 text-xs text-smoke tnum">
          {(title || rating) && (
            <span className="shrink-0">
              {title}
              {title && rating ? " · " : ""}
              {rating}
            </span>
          )}
          {taken.length > 0 && (
            <span className="flex min-w-0 items-center overflow-hidden" aria-label={`Has taken ${taken.length} pieces`}>
              {taken.map((piece, i) => (
                <PieceIcon key={i} color={opponent} piece={piece} className="-mr-1.5 h-4 w-4 opacity-80" />
              ))}
            </span>
          )}
          {lead > 0 && <span className="ml-1.5 shrink-0 text-ash">+{lead}</span>}
        </div>
      </div>
      {clock && (
        <div
          className={cx(
            "shrink-0 rounded-sm px-2.5 py-1 text-right text-[1.625rem] font-medium leading-none tracking-[-0.01em] tnum transition-colors duration-200 lg:text-[1.875rem]",
            clock.running
              ? low
                ? "bg-claret text-bone"
                : "bg-bone text-night"
              : low
                ? "text-claret-light"
                : "text-ash",
          )}
          role="timer"
          aria-label={`${color === "w" ? "White" : "Black"} clock`}
        >
          {formatClock(clock.ms)}
        </div>
      )}
    </div>
  );
}
