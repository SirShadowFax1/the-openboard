"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type { Chess, Color, PieceSymbol, Square } from "chess.js";
import { Chessboard, type PieceDropHandlerArgs, type PieceHandlerArgs, type SquareHandlerArgs } from "react-chessboard";
import { findKing, type MoveInput } from "@/lib/chess";
import PromotionModal from "./PromotionModal";

const DARK_SQUARE = "#5a3d28"; // smoked walnut
const LIGHT_SQUARE = "#d7ba8d"; // antique parchment

const LAST_MOVE_TINT = "rgba(201, 162, 39, 0.42)";
const SELECTED_RING = "inset 0 0 0 4px rgba(232, 207, 122, 0.95)";
const MOVE_DOT = "radial-gradient(circle, rgba(28, 16, 8, 0.45) 0 18%, transparent 20%)";
const CAPTURE_RING = "radial-gradient(circle, transparent 0 62%, rgba(28, 16, 8, 0.5) 64% 76%, transparent 78%)";
const CHECK_GLOW = "radial-gradient(circle, rgba(220, 38, 38, 0.95) 0%, rgba(139, 30, 30, 0.6) 40%, transparent 72%)";

/** Board width: as large as the viewport allows next to the chronicle panel. */
export const BOARD_SIZE_CLASS =
  "w-[min(100%,calc(100dvh-12.5rem))] min-w-[280px] lg:w-[min(calc(100vw-30rem),calc(100dvh-10.5rem))]";

type ChessBoardViewProps = {
  id: string;
  /** Current game, including history (for the last-move highlight). */
  game: Chess;
  orientation?: "white" | "black";
  /** The side the viewer may move right now, or null for a view-only board. */
  movableColor: Color | null;
  /** Called with a move already checked against `game`'s legal moves. */
  onMove: (move: MoveInput) => void;
  className?: string;
};

/**
 * The walnut-and-parchment board with drag or click-to-move, legal-move hints,
 * last-move and check highlights, and the promotion picker.
 */
export default function ChessBoardView({
  id,
  game,
  orientation = "white",
  movableColor,
  onMove,
  className = "",
}: ChessBoardViewProps) {
  const fen = game.fen();
  // Selection and pending promotion are tied to the position they were made in,
  // so they disappear by themselves when the position changes.
  const [selection, setSelection] = useState<{ fen: string; square: Square } | null>(null);
  const [promotion, setPromotion] = useState<{ fen: string; from: Square; to: Square } | null>(null);
  const selected = selection?.fen === fen ? selection.square : null;
  const pendingPromotion = promotion?.fen === fen ? promotion : null;

  const turn = game.turn();
  const canMove = movableColor !== null && movableColor === turn && !game.isGameOver() && !pendingPromotion;
  const lastMove = useMemo(() => game.history({ verbose: true }).at(-1), [game]);
  const legalTargets = useMemo(
    () => (selected && canMove ? game.moves({ square: selected, verbose: true }) : []),
    [game, selected, canMove],
  );

  function attemptMove(from: Square, to: Square): boolean {
    if (!canMove) return false;
    const candidates = game.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (candidates.length === 0) return false;
    setSelection(null);
    if (candidates.some((m) => m.isPromotion())) {
      // Piece snaps back until a rank is chosen; the modal then makes the move.
      setPromotion({ fen, from, to });
      return false;
    }
    onMove({ from, to });
    return true;
  }

  function handlePromotion(piece: PieceSymbol) {
    if (!pendingPromotion) return;
    setPromotion(null);
    onMove({ from: pendingPromotion.from, to: pendingPromotion.to, promotion: piece });
  }

  function handleSquareClick({ piece, square }: SquareHandlerArgs) {
    if (!canMove) return;
    const sq = square as Square;
    if (selected && legalTargets.some((m) => m.to === sq)) {
      attemptMove(selected, sq);
      return;
    }
    if (piece && piece.pieceType[0] === turn && sq !== selected) setSelection({ fen, square: sq });
    else setSelection(null);
  }

  function handlePieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (!targetSquare || sourceSquare === targetSquare) return false;
    return attemptMove(sourceSquare as Square, targetSquare as Square);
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
  if (game.inCheck()) {
    const king = findKing(game, turn);
    if (king) addStyle(king, { backgroundImage: CHECK_GLOW });
  }
  if (selected) addStyle(selected, { boxShadow: SELECTED_RING });
  for (const m of legalTargets) {
    addStyle(m.to, { backgroundImage: m.isCapture() ? CAPTURE_RING : MOVE_DOT, cursor: "pointer" });
  }

  return (
    <>
      <div className={`stone-frame ${className}`}>
        <Chessboard
          options={{
            id,
            position: fen,
            boardOrientation: orientation,
            darkSquareStyle: { backgroundColor: DARK_SQUARE },
            lightSquareStyle: { backgroundColor: LIGHT_SQUARE },
            squareStyles,
            dropSquareStyle: { boxShadow: "inset 0 0 0 4px rgba(232, 207, 122, 0.7)" },
            darkSquareNotationStyle: { color: LIGHT_SQUARE, fontFamily: "var(--font-cinzel)", fontWeight: 700 },
            lightSquareNotationStyle: { color: DARK_SQUARE, fontFamily: "var(--font-cinzel)", fontWeight: 700 },
            animationDurationInMs: 200,
            allowDragging: canMove,
            canDragPiece: ({ piece }: PieceHandlerArgs) => piece.pieceType[0] === turn,
            onPieceDrag: ({ square }: PieceHandlerArgs) =>
              setSelection(square ? { fen, square: square as Square } : null),
            onPieceDrop: handlePieceDrop,
            onSquareClick: handleSquareClick,
          }}
        />
      </div>
      {pendingPromotion && (
        <PromotionModal color={turn} onSelect={handlePromotion} onCancel={() => setPromotion(null)} />
      )}
    </>
  );
}
