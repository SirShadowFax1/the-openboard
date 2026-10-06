"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import { buildGame, capturedPieces, getOutcome, materialBalance, type MoveInput } from "@/lib/chess";
import { playMoveSounds, setMuted } from "@/lib/sound";
import ChessBoardView, { BOARD_SIZE_CLASS } from "./ChessBoardView";
import ChroniclePanel, { PanelButton } from "./ChroniclePanel";
import GameOverModal from "./GameOverModal";

export default function LocalGame() {
  const [moves, setMoves] = useState<MoveInput[]>([]);
  // Move count at which the player dismissed the game-over modal.
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [muted, setMutedState] = useState(false);

  const game = useMemo(() => buildGame(moves), [moves]);
  const outcome = getOutcome(game);

  function commit(input: MoveInput) {
    const next = buildGame(moves);
    try {
      const result = next.move(input);
      setMoves([...moves, input]);
      playMoveSounds(result.isCapture(), next.inCheck(), next.isGameOver());
    } catch {
      // The board only offers legal moves; nothing to do if one slips through.
    }
  }

  function handleUndo() {
    if (moves.length > 0) setMoves(moves.slice(0, -1));
  }

  function handleReset() {
    setMoves([]);
    setDismissedAt(null);
  }

  function toggleMute() {
    setMuted(!muted);
    setMutedState(!muted);
  }

  const showGameOver = outcome !== null && dismissedAt !== moves.length;

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col items-center gap-6 px-4 pb-6 lg:flex-row lg:items-stretch lg:justify-center lg:gap-8 lg:px-8">
        <div className="flex items-center justify-center">
          <ChessBoardView
            id="local-hotseat"
            game={game}
            movableColor={outcome ? null : game.turn()}
            onMove={commit}
            className={BOARD_SIZE_CLASS}
          />
        </div>
        <div className="w-full max-w-md lg:w-[22rem] lg:max-w-none">
          <ChroniclePanel
            turn={game.turn()}
            inCheck={game.inCheck()}
            isOver={outcome !== null}
            overHint="Undo or reset to fight again"
            sanHistory={game.history()}
            captured={capturedPieces(game)}
            balance={materialBalance(game)}
            pgn={game.pgn()}
            muted={muted}
            onToggleMute={toggleMute}
            actions={
              <>
                <PanelButton onClick={handleUndo} disabled={moves.length === 0}>
                  <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo Move
                </PanelButton>
                <PanelButton primary onClick={handleReset} disabled={moves.length === 0}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset Board
                </PanelButton>
              </>
            }
          />
        </div>
      </div>

      {showGameOver && outcome && (
        <GameOverModal
          outcome={outcome}
          moveCount={Math.ceil(moves.length / 2)}
          onNewGame={handleReset}
          onUndo={handleUndo}
          onReview={() => setDismissedAt(moves.length)}
        />
      )}
    </>
  );
}
