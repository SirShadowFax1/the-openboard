"use client";

import { Crown, RotateCcw, Scale, ScrollText, Undo2 } from "lucide-react";
import { describeOutcome, type Outcome } from "@/lib/chess";
import RoyalModal from "./RoyalModal";

type GameOverModalProps = {
  outcome: Outcome;
  moveCount: number;
  onNewGame: () => void;
  onUndo: () => void;
  onReview: () => void;
};

export default function GameOverModal({ outcome, moveCount, onNewGame, onUndo, onReview }: GameOverModalProps) {
  const { title, subtitle, body } = describeOutcome(outcome, moveCount);
  const Emblem = outcome.kind === "checkmate" ? Crown : Scale;

  return (
    <RoyalModal labelledBy="gameover-title" onClose={onReview}>
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-gold bg-walnut shadow-[0_0_0_4px_rgba(201,162,39,0.25),0_6px_16px_rgba(0,0,0,0.4)]">
        <Emblem className="h-8 w-8 text-gold-light" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <p className="mt-4 font-display text-xs tracking-[0.3em] text-ink-soft uppercase">
        {outcome.kind === "checkmate" ? "Checkmate" : "The Battle Is Drawn"}
      </p>
      <h2 id="gameover-title" className="mt-1 font-display text-3xl font-bold text-ink">
        {title}
      </h2>
      <p className="mt-1 font-display text-lg font-semibold text-blood">{subtitle}</p>
      <div className="mx-auto my-4 h-px w-2/3 bg-gradient-to-r from-transparent via-walnut/50 to-transparent" />
      <p className="text-lg leading-snug text-ink-soft italic">{body}</p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={onNewGame}
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-gold bg-walnut px-4 py-2 font-display text-sm font-semibold text-parchment-light shadow transition hover:bg-walnut-dark focus-visible:outline-2 focus-visible:outline-gold"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> New Battle
        </button>
        <button
          type="button"
          onClick={onUndo}
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-walnut/50 px-4 py-2 font-display text-sm font-semibold text-ink transition hover:bg-walnut/10"
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo Last Move
        </button>
        <button
          type="button"
          onClick={onReview}
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-walnut/50 px-4 py-2 font-display text-sm font-semibold text-ink transition hover:bg-walnut/10"
        >
          <ScrollText className="h-4 w-4" aria-hidden="true" /> Survey the Field
        </button>
      </div>
    </RoyalModal>
  );
}
