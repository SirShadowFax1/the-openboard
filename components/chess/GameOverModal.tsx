"use client";

import { CrownMark, ScalesMark } from "@/components/Heraldry";
import { AccentTitle } from "@/components/ui/primitives";
import { describeOutcome, scoreLine, type Outcome } from "@/lib/chess";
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
  const winner = outcome.kind === "checkmate" ? outcome.winner : null;
  const Emblem = winner ? CrownMark : ScalesMark;

  return (
    <Dialog labelledBy="gameover-title" onClose={onReview} className="text-center" beam>
      <Emblem className="mx-auto h-11 w-11 text-signal" />
      <p className="label mt-5 text-fg-3">{label}</p>
      <h2 id="gameover-title" className="mt-3 text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.035em] text-fg">
        <AccentTitle text={title} />
      </h2>
      <p className="mt-2 text-fg-2">{subtitle}</p>
      <p className="mt-6 font-mono text-4xl font-semibold tracking-[-0.03em] text-fg">{scoreLine(winner)}</p>
      <p className="label mt-2 text-fg-3">{note}</p>
      <div className="mt-8 grid gap-2.5 sm:grid-cols-2">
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
