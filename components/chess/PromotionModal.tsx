"use client";

import type { Color, PieceSymbol } from "chess.js";
import { COLOR_NAME, pieceGlyph } from "@/lib/chess";
import RoyalModal from "./RoyalModal";

const CHOICES: Array<{ piece: PieceSymbol; name: string }> = [
  { piece: "q", name: "Queen" },
  { piece: "r", name: "Rook" },
  { piece: "b", name: "Bishop" },
  { piece: "n", name: "Knight" },
];

type PromotionModalProps = {
  color: Color;
  onSelect: (piece: PieceSymbol) => void;
  onCancel: () => void;
};

export default function PromotionModal({ color, onSelect, onCancel }: PromotionModalProps) {
  return (
    <RoyalModal labelledBy="promotion-title" onClose={onCancel}>
      <p className="font-display text-xs tracking-[0.3em] text-ink-soft uppercase">A Pawn Is Knighted</p>
      <h2 id="promotion-title" className="mt-2 font-display text-2xl font-bold text-ink">
        Choose Its New Rank
      </h2>
      <p className="mt-2 text-ink-soft italic">
        The {COLOR_NAME[color].toLowerCase()} pawn has reached the far bank. Into what shall it be raised?
      </p>
      <div className="mt-6 grid grid-cols-4 gap-3">
        {CHOICES.map(({ piece, name }) => (
          <button
            key={piece}
            type="button"
            onClick={() => onSelect(piece)}
            className="group flex flex-col items-center gap-1 rounded-md border border-walnut/40 bg-walnut/10 py-3 transition hover:-translate-y-0.5 hover:border-gold hover:bg-gold/20 focus-visible:outline-2 focus-visible:outline-gold"
          >
            <span
              className={`text-5xl leading-none ${
                color === "w"
                  ? "text-parchment-light [text-shadow:0_0_1px_#2b1d12,0_0_1px_#2b1d12,0_1px_2px_#2b1d12]"
                  : "text-ink"
              }`}
              aria-hidden="true"
            >
              {pieceGlyph(piece)}
            </span>
            <span className="font-display text-xs font-semibold text-ink">{name}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="mt-5 text-sm text-ink-soft underline decoration-walnut/40 underline-offset-4 hover:text-ink"
      >
        Withdraw the move
      </button>
    </RoyalModal>
  );
}
