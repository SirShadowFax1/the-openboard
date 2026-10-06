"use client";

import { useMemo, useState } from "react";
import type { Color } from "chess.js";
import { ArrowDownUp, Palette, RotateCcw, Undo2, Volume2, VolumeX } from "lucide-react";
import { playMoveSounds, setMuted } from "@/lib/audio";
import { useBoardTheme } from "@/lib/board-theme";
import { buildGame, capturedPieces, COLOR_NAME, getOutcome, materialBalance, outcomeLine, scoreLine, type MoveInput } from "@/lib/chess";
import { button } from "@/lib/ui";
import { useGameShortcuts, useHistoryView } from "@/lib/use-game-view";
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
  const { theme, next: nextTheme } = useBoardTheme();

  const game = useMemo(() => buildGame(moves), [moves]);
  const history = useHistoryView(game);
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

  useGameShortcuts({
    f: () => setFlipped((f) => !f),
    m: toggleMute,
    t: nextTheme,
    ArrowLeft: history.back,
    ArrowRight: history.forward,
    Home: history.start,
    End: history.live,
  });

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

  const status = outcome ? outcomeLine(outcome) : `${COLOR_NAME[turn]} to move${game.inCheck() ? " · check" : ""}`;
  const winner = outcome?.kind === "checkmate" ? outcome.winner : null;

  return (
    <>
      <GameShell
        board={
          <ChessBoardView
            id="local-hotseat"
            game={history.shown}
            theme={theme}
            orientation={flipped ? "black" : "white"}
            movableColor={outcome || !history.isLive ? null : turn}
            onMove={commit}
          />
        }
        top={strip(bottomColor === "w" ? "b" : "w")}
        bottom={strip(bottomColor)}
        side={
          <>
            <RailHeader
              eyebrow="Local · Hotseat · Unrated"
              status={status}
              controls={
                <>
                  <IconButton label={`Board: ${theme.name}`} shortcut="T" onClick={nextTheme}>
                    <Palette className="h-4 w-4" strokeWidth={1.7} />
                  </IconButton>
                  <IconButton label="Flip the board" shortcut="F" onClick={() => setFlipped(!flipped)} pressed={flipped}>
                    <ArrowDownUp className="h-4 w-4" strokeWidth={1.7} />
                  </IconButton>
                  <IconButton label={muted ? "Unmute" : "Mute"} shortcut="M" onClick={toggleMute}>
                    {muted ? <VolumeX className="h-4 w-4" strokeWidth={1.7} /> : <Volume2 className="h-4 w-4" strokeWidth={1.7} />}
                  </IconButton>
                </>
              }
            />
            <Scoresheet
              moves={game.history()}
              pgn={game.pgn()}
              ply={history.ply}
              isLive={history.isLive}
              onSelect={history.go}
              onLive={history.live}
              result={outcome ? scoreLine(winner) : null}
              resultNote={outcome ? outcomeLine(outcome) : null}
            />
            <RailActions>
              <button type="button" onClick={handleUndo} disabled={moves.length === 0} className={button({ variant: "secondary", size: "sm" })}>
                <Undo2 className="h-3.5 w-3.5" strokeWidth={2} /> Undo move
              </button>
              <button type="button" onClick={handleReset} disabled={moves.length === 0} className={button({ variant: "secondary", size: "sm" })}>
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} /> Reset board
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
