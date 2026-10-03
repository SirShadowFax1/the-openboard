"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type { Move, PieceSymbol, Square } from "chess.js";
import { Chessboard, type PieceDropHandlerArgs, type PieceHandlerArgs, type SquareHandlerArgs } from "react-chessboard";
import {
  buildGame,
  capturedPieces,
  findKing,
  getOutcome,
  materialBalance,
  type MoveInput,
} from "@/lib/chess";
import { playSound, setMuted } from "@/lib/sound";
import ChroniclePanel from "./ChroniclePanel";
import GameOverModal from "./GameOverModal";
import PromotionModal from "./PromotionModal";

const DARK_SQUARE = "#5a3d28"; // smoked walnut
const LIGHT_SQUARE = "#d7ba8d"; // antique parchment

const LAST_MOVE_TINT = "rgba(201, 162, 39, 0.42)";
const SELECTED_RING = "inset 0 0 0 4px rgba(232, 207, 122, 0.95)";
const MOVE_DOT = "radial-gradient(circle, rgba(28, 16, 8, 0.45) 0 18%, transparent 20%)";
const CAPTURE_RING = "radial-gradient(circle, transparent 0 62%, rgba(28, 16, 8, 0.5) 64% 76%, transparent 78%)";
const CHECK_GLOW = "radial-gradient(circle, rgba(220, 38, 38, 0.95) 0%, rgba(139, 30, 30, 0.6) 40%, transparent 72%)";

function playMoveSounds(move: Move, check: boolean, gameOver: boolean) {
  playSound(move.isCapture() ? "capture" : "move");
  if (gameOver) playSound("gameover");
  else if (check) playSound("check");
}

export default function LocalGame() {
  const [moves, setMoves] = useState<MoveInput[]>([]);
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  // Move count at which the player dismissed the game-over modal.
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [muted, setMutedState] = useState(false);

  const game = useMemo(() => buildGame(moves), [moves]);
  const history = useMemo(() => game.history({ verbose: true }), [game]);
  const outcome = getOutcome(game);
  const turn = game.turn();
  const inCheck = game.inCheck();
  const lastMove = history.at(-1);

  const legalTargets = useMemo(
    () => (selected ? game.moves({ square: selected, verbose: true }) : []),
    [game, selected],
  );

  function commit(input: MoveInput): boolean {
    const next = buildGame(moves);
    let result: Move;
    try {
      result = next.move(input);
    } catch {
      return false;
    }
    setMoves([...moves, input]);
    setSelected(null);
    playMoveSounds(result, next.inCheck(), next.isGameOver());
    return true;
  }

  function attemptMove(from: Square, to: Square): boolean {
    if (outcome || pendingPromotion) return false;
    const candidates = game.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (candidates.length === 0) return false;
    if (candidates.some((m) => m.isPromotion())) {
      // Piece snaps back until a rank is chosen; the modal then commits the move.
      setPendingPromotion({ from, to });
      setSelected(null);
      return false;
    }
    return commit({ from, to });
  }

  function handlePromotion(piece: PieceSymbol) {
    if (!pendingPromotion) return;
    const { from, to } = pendingPromotion;
    setPendingPromotion(null);
    commit({ from, to, promotion: piece });
  }

  function handleSquareClick({ piece, square }: SquareHandlerArgs) {
    if (outcome || pendingPromotion) return;
    const sq = square as Square;
    if (selected && legalTargets.some((m) => m.to === sq)) {
      attemptMove(selected, sq);
      return;
    }
    if (piece && piece.pieceType[0] === turn && sq !== selected) setSelected(sq);
    else setSelected(null);
  }

  function handlePieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (!targetSquare || sourceSquare === targetSquare) return false;
    return attemptMove(sourceSquare as Square, targetSquare as Square);
  }

  function handleUndo() {
    if (moves.length === 0) return;
    setMoves(moves.slice(0, -1));
    setSelected(null);
    setPendingPromotion(null);
  }

  function handleReset() {
    setMoves([]);
    setSelected(null);
    setPendingPromotion(null);
    setDismissedAt(null);
  }

  function toggleMute() {
    setMuted(!muted);
    setMutedState(!muted);
  }

  // Highlight layers: last move, check, selection, and legal-move hints.
  const squareStyles: Record<string, CSSProperties> = {};
  const addStyle = (sq: string, style: CSSProperties) => {
    const prev = squareStyles[sq] ?? {};
    const images = [style.backgroundImage, prev.backgroundImage].filter(Boolean).join(", ");
    squareStyles[sq] = { ...prev, ...style, ...(images ? { backgroundImage: images } : {}) };
  };
  if (lastMove) {
    addStyle(lastMove.from, { backgroundColor: LAST_MOVE_TINT });
    addStyle(lastMove.to, { backgroundColor: LAST_MOVE_TINT });
  }
  if (inCheck) {
    const king = findKing(game, turn);
    if (king) addStyle(king, { backgroundImage: CHECK_GLOW });
  }
  if (selected) addStyle(selected, { boxShadow: SELECTED_RING });
  for (const m of legalTargets) {
    addStyle(m.to, { backgroundImage: m.isCapture() ? CAPTURE_RING : MOVE_DOT, cursor: "pointer" });
  }

  const showGameOver = outcome !== null && dismissedAt !== moves.length;

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col items-center gap-6 px-4 pb-6 lg:flex-row lg:items-stretch lg:justify-center lg:gap-8 lg:px-8">
        <div className="flex items-center justify-center">
          <div className="stone-frame w-[min(100%,calc(100dvh-9rem))] min-w-[280px] lg:w-[min(calc(100vw-30rem),calc(100dvh-7rem))]">
            <Chessboard
              options={{
                id: "local-hotseat",
                position: game.fen(),
                boardOrientation: "white",
                darkSquareStyle: { backgroundColor: DARK_SQUARE },
                lightSquareStyle: { backgroundColor: LIGHT_SQUARE },
                squareStyles,
                dropSquareStyle: { boxShadow: "inset 0 0 0 4px rgba(232, 207, 122, 0.7)" },
                darkSquareNotationStyle: { color: LIGHT_SQUARE, fontFamily: "var(--font-cinzel)", fontWeight: 700 },
                lightSquareNotationStyle: { color: DARK_SQUARE, fontFamily: "var(--font-cinzel)", fontWeight: 700 },
                animationDurationInMs: 200,
                allowDragging: !outcome && !pendingPromotion,
                canDragPiece: ({ piece }: PieceHandlerArgs) => piece.pieceType[0] === turn,
                onPieceDrag: ({ square }: PieceHandlerArgs) => setSelected(square as Square | null),
                onPieceDrop: handlePieceDrop,
                onSquareClick: handleSquareClick,
              }}
            />
          </div>
        </div>
        <div className="w-full max-w-md lg:w-[22rem] lg:max-w-none">
          <ChroniclePanel
            turn={turn}
            inCheck={inCheck}
            isOver={outcome !== null}
            sanHistory={history.map((m) => m.san)}
            captured={capturedPieces(game)}
            balance={materialBalance(game)}
            pgn={game.pgn()}
            muted={muted}
            onToggleMute={toggleMute}
            onUndo={handleUndo}
            onReset={handleReset}
          />
        </div>
      </div>

      {pendingPromotion && (
        <PromotionModal color={turn} onSelect={handlePromotion} onCancel={() => setPendingPromotion(null)} />
      )}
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
