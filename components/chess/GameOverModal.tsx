"use client";

import { CrownMark, ScalesMark } from "@/components/Heraldry";
import { describeOutcome, type Outcome } from "@/lib/chess";
import { button } from "@/lib/ui";
import Dialog from "./Dialog";

type GameOverModalProps = {
  outcome: Outcome;
  moveCount: number;
  onNewGame: () => void;
  onUndo: () => void;
  onReview: () => void;
};

export default function GameOverModal({ outcome, moveCount, onNewGame, onUndo, onReview }: GameOverModalProps) {
  const { label, title, subtitle, note } = describeOutcome(outcome, moveCount);
  const decisive = outcome.kind === "checkmate";
  const Emblem = decisive ? CrownMark : ScalesMark;

  return (
    <Dialog labelledBy="gameover-title" onClose={onReview} className="text-center">
      <Emblem className="mx-auto h-11 w-11 text-brass" />
      <p className="eyebrow mt-6">{label}</p>
      <h2 id="gameover-title" className="mt-3 font-serif text-[2.625rem] font-medium leading-[1.05] text-bone">
        {title}
      </h2>
      <p className="mt-2 font-serif text-xl italic text-ash">{subtitle}</p>
      <p className="mt-6 text-sm text-smoke">{note}</p>
      <div className="mt-8 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={onNewGame} className={button()}>
          New game
        </button>
        <button type="button" onClick={onUndo} className={button({ variant: "secondary" })}>
          Undo last move
        </button>
      </div>
      <button type="button" onClick={onReview} className={`${button({ variant: "ghost", size: "sm" })} mt-3`}>
        Review the board
      </button>
    </Dialog>
  );
}
