"use client";

import type { Color, PieceSymbol } from "chess.js";
import { button } from "@/lib/ui";
import Dialog from "./Dialog";
import { PieceIcon } from "./pieces";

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
    <Dialog labelledBy="promotion-title" onClose={onCancel} className="max-w-[24rem] text-center">
      <p className="eyebrow">Promotion</p>
      <h2 id="promotion-title" className="mt-3 font-serif text-3xl font-medium text-bone">
        Raise the pawn
      </h2>
      <div className="mt-7 grid grid-cols-4 gap-2">
        {CHOICES.map(({ piece, name }) => (
          <button
            key={piece}
            type="button"
            onClick={() => onSelect(piece)}
            className="group flex flex-col items-center gap-2 rounded-sm border border-rule bg-panel-raised px-1 pb-3 pt-2 transition-colors hover:border-brass/60 hover:bg-panel-hover"
          >
            <span className="flex aspect-square w-full items-center justify-center rounded-[2px] bg-maple/90">
              <PieceIcon color={color} piece={piece} className="h-[78%] w-[78%]" />
            </span>
            <span className="text-xs font-medium text-ash group-hover:text-bone">{name}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={onCancel} className={`${button({ variant: "ghost", size: "sm" })} mt-5`}>
        Take the move back
      </button>
    </Dialog>
  );
}
