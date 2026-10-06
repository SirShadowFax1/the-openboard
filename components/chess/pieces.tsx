"use client";

import type { Color, PieceSymbol } from "chess.js";
import { defaultPieces, type PieceRenderObject } from "react-chessboard";

const IVORY = "#f7f3ea";
const EBONY = "#25272c";
// A short contact shadow makes the pieces sit on the board instead of floating over it.
const SHADOW = "drop-shadow(0 1.5px 1.2px rgb(0 0 0 / 0.32))";

type PieceProps = Parameters<PieceRenderObject[string]>[0];

/** The standard piece set, finished in ivory and ebony. */
export const PIECES: PieceRenderObject = Object.fromEntries(
  Object.entries(defaultPieces).map(([key, render]) => [
    key,
    (props?: PieceProps) =>
      render({
        ...props,
        fill: key.startsWith("w") ? IVORY : EBONY,
        svgStyle: { filter: SHADOW, ...props?.svgStyle },
      }),
  ]),
);

/** A single piece, sized by its container. */
export function PieceIcon({ color, piece, className = "h-5 w-5" }: { color: Color; piece: PieceSymbol; className?: string }) {
  const render = PIECES[`${color}${piece.toUpperCase()}`];
  return (
    <span className={`inline-block shrink-0 ${className}`} aria-hidden="true">
      {render?.()}
    </span>
  );
}
