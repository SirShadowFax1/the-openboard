"use client";

import { useEffect } from "react";
import type { Color, PieceSymbol } from "chess.js";
import { AccentTitle } from "@/components/ui/primitives";
import { button } from "@/lib/ui";
import Dialog from "./Dialog";
import { PieceIcon } from "./pieces";

const CHOICES: Array<{ piece: PieceSymbol; name: string; key: string }> = [
  { piece: "q", name: "Queen", key: "Q" },
  { piece: "r", name: "Rook", key: "R" },
  { piece: "b", name: "Bishop", key: "B" },
  { piece: "n", name: "Knight", key: "N" },
];

type PromotionModalProps = {
  color: Color;
  onSelect: (piece: PieceSymbol) => void;
  onCancel: () => void;
};

export default function PromotionModal({ color, onSelect, onCancel }: PromotionModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const choice = CHOICES.find((c) => c.key === e.key.toUpperCase());
      if (choice && !e.metaKey && !e.ctrlKey) onSelect(choice.piece);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSelect]);

  return (
    <Dialog labelledBy="promotion-title" onClose={onCancel} className="max-w-[25rem] text-center">
      <p className="label text-signal">Promotion</p>
      <h2 id="promotion-title" className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-fg">
        <AccentTitle text="Raise the pawn" />
      </h2>
      <div className="mt-7 grid grid-cols-4 gap-2">
        {CHOICES.map(({ piece, name, key }) => (
          <button
            key={piece}
            type="button"
            onClick={() => onSelect(piece)}
            className="group flex flex-col items-center gap-2 rounded-xl border border-line bg-raised p-1.5 pb-2.5 shadow-[0_3px_0_0_#050506] transition-[transform,box-shadow,border-color] duration-100 hover:border-line-strong active:translate-y-[3px] active:shadow-none"
          >
            <span className="flex aspect-square w-full items-center justify-center rounded-lg bg-[#e7e2d8] transition-transform group-hover:scale-[1.03]">
              <PieceIcon color={color} piece={piece} className="h-[80%] w-[80%]" />
            </span>
            <span className="flex items-center gap-1.5 text-xs font-medium text-fg-2 group-hover:text-fg">
              {name}
              <span className="font-mono text-[0.625rem] text-fg-3">{key}</span>
            </span>
          </button>
        ))}
      </div>
      <button type="button" onClick={onCancel} className={`${button({ variant: "ghost", size: "sm" })} mt-5`}>
        Take the move back
      </button>
    </Dialog>
  );
}
