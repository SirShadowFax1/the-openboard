"use client";

import { useMemo, useState } from "react";
import type { Color } from "chess.js";
import { ArrowDownUp, RotateCcw, Undo2, Volume2, VolumeX } from "lucide-react";
import { playMoveSounds, setMuted } from "@/lib/audio";
import { buildGame, capturedPieces, COLOR_NAME, getOutcome, materialBalance, outcomeLine, type MoveInput } from "@/lib/chess";
import { button } from "@/lib/ui";
import ChessBoardView from "./ChessBoardView";
import GameOverModal from "./GameOverModal";
import GameShell, { IconButton, RailActions, RailHeader } from "./GameShell";
import PlayerStrip from "./PlayerStrip";
import Scoresheet from "./Scoresheet";

export default function LocalGame() {
  const [moves, setMoves] = useState<MoveInput[]>([]);
  // Move count at which the player dismissed the game-over dialog.
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [muted, setMutedState] = useState(false);
  const [flipped, setFlipped] = useState(false);

  const game = useMemo(() => buildGame(moves), [moves]);
  const outcome = getOutcome(game);
  const turn = game.turn();
  const lost = capturedPieces(game);
  const balance = materialBalance(game);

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

  const bottomColor: Color = flipped ? "b" : "w";
  const strip = (color: Color) => (
    <PlayerStrip
      color={color}
      name={COLOR_NAME[color]}
      taken={color === "w" ? lost.b : lost.w}
      lead={color === "w" ? balance : -balance}
      toMove={!outcome && turn === color}
    />
  );

  const status = outcome
    ? outcomeLine(outcome)
    : `${COLOR_NAME[turn]} to move${game.inCheck() ? " · check" : ""}`;
  const result = outcome ? (outcome.kind === "checkmate" ? (outcome.winner === "w" ? "1–0" : "0–1") : "½–½") : null;

  return (
    <>
      <GameShell
        board={
          <ChessBoardView
            id="local-hotseat"
            game={game}
            orientation={flipped ? "black" : "white"}
            movableColor={outcome ? null : turn}
            onMove={commit}
          />
        }
        top={strip(bottomColor === "w" ? "b" : "w")}
        bottom={strip(bottomColor)}
        side={
          <>
            <RailHeader
              eyebrow="Local · Hotseat"
              status={status}
              controls={
                <>
                  <IconButton label="Flip the board" onClick={() => setFlipped(!flipped)} pressed={flipped}>
                    <ArrowDownUp className="h-4 w-4" strokeWidth={1.6} />
                  </IconButton>
                  <IconButton label={muted ? "Unmute" : "Mute"} onClick={toggleMute}>
                    {muted ? <VolumeX className="h-4 w-4" strokeWidth={1.6} /> : <Volume2 className="h-4 w-4" strokeWidth={1.6} />}
                  </IconButton>
                </>
              }
            />
            <Scoresheet
              moves={game.history()}
              pgn={game.pgn()}
              result={result}
              resultNote={outcome ? outcomeLine(outcome) : null}
            />
            <RailActions>
              <button type="button" onClick={handleUndo} disabled={moves.length === 0} className={button({ variant: "secondary", size: "sm" })}>
                <Undo2 className="h-3.5 w-3.5" strokeWidth={1.8} /> Undo move
              </button>
              <button type="button" onClick={handleReset} disabled={moves.length === 0} className={button({ variant: "secondary", size: "sm" })}>
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.8} /> Reset board
              </button>
            </RailActions>
          </>
        }
      />

      {outcome && dismissedAt !== moves.length && (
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
