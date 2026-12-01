"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type { Chess, Color, PieceSymbol, Square } from "chess.js";
import { Chessboard, type PieceDropHandlerArgs, type PieceHandlerArgs, type SquareHandlerArgs } from "react-chessboard";
import { BOARD_THEMES, type BoardTheme } from "@/lib/board-theme";
import { findKing, type MoveInput } from "@/lib/chess";
import { cx } from "@/lib/ui";
import { PIECES } from "./pieces";
import PromotionModal from "./PromotionModal";

const SELECTED_RING = "inset 0 0 0 3px rgb(227 181 91 / 0.9)";
const MOVE_DOT = "radial-gradient(circle, rgb(16 17 20 / 0.28) 0 15%, transparent 16.5%)";
const CAPTURE_RING = "radial-gradient(circle, transparent 0 66%, rgb(16 17 20 / 0.3) 67.5% 80%, transparent 81.5%)";
const CHECK = "radial-gradient(circle, rgb(239 91 85 / 0.95) 0%, rgb(239 91 85 / 0.5) 36%, transparent 70%)";
const DROP_TARGET = "inset 0 0 0 3px rgb(255 255 255 / 0.6)";

type ChessBoardViewProps = {
  id: string;
  /** Position to show, including history (for the last-move highlight). */
  game: Chess;
  orientation?: "white" | "black";
  /** The side the viewer may move right now, or null for a view-only board. */
  movableColor: Color | null;
  /** Called with a move already checked against `game`'s legal moves. */
  onMove?: (move: MoveInput) => void;
  theme?: BoardTheme;
  className?: string;
};

/**
 * The board: drag or click to move, legal-move hints, last-move and check highlights,
 * mono coordinates in the corner squares, and the promotion picker.
 */
export default function ChessBoardView({
  id,
  game,
  orientation = "white",
  movableColor,
  onMove,
  theme = BOARD_THEMES[0],
  className,
}: ChessBoardViewProps) {
  const fen = game.fen();
  // Selection and pending promotion belong to the position they were made in,
  // so they clear themselves when the position changes.
  const [selection, setSelection] = useState<{ fen: string; square: Square } | null>(null);
  const [promotion, setPromotion] = useState<{ fen: string; from: Square; to: Square } | null>(null);
  const selected = selection?.fen === fen ? selection.square : null;
  const pendingPromotion = promotion?.fen === fen ? promotion : null;

  const turn = game.turn();
  const canMove =
    !!onMove && movableColor !== null && movableColor === turn && !game.isGameOver() && !pendingPromotion;
  const lastMove = useMemo(() => game.history({ verbose: true }).at(-1), [game]);
  const legalTargets = useMemo(
    () => (selected && canMove ? game.moves({ square: selected, verbose: true }) : []),
    [game, selected, canMove],
  );

  function attemptMove(from: Square, to: Square): boolean {
    if (!canMove || !onMove) return false;
    const candidates = game.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (candidates.length === 0) return false;
    setSelection(null);
    if (candidates.some((m) => m.isPromotion())) {
      // The piece snaps back until a rank is chosen; the picker then makes the move.
      setPromotion({ fen, from, to });
      return false;
    }
    onMove({ from, to });
    return true;
  }

  function handlePromotion(piece: PieceSymbol) {
    if (!pendingPromotion || !onMove) return;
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

  // Highlight layers: last move, check, selection, legal-move hints.
  const squareStyles: Record<string, CSSProperties> = {};
  const addStyle = (sq: string, style: CSSProperties) => {
    const prev = squareStyles[sq] ?? {};
    const images = [style.backgroundImage, prev.backgroundImage].filter(Boolean).join(", ");
    squareStyles[sq] = { ...prev, ...style, ...(images ? { backgroundImage: images } : {}) };
  };
  if (lastMove) {
    addStyle(lastMove.from, { backgroundColor: theme.lastMove });
    addStyle(lastMove.to, { backgroundColor: theme.lastMove });
  }
  if (game.inCheck()) {
    const king = findKing(game, turn);
    if (king) addStyle(king, { backgroundImage: CHECK });
  }
  if (selected) addStyle(selected, { boxShadow: SELECTED_RING });
  for (const m of legalTargets) {
    addStyle(m.to, { backgroundImage: m.isCapture() ? CAPTURE_RING : MOVE_DOT, cursor: "pointer" });
  }

  const notation: CSSProperties = {
    fontFamily: "var(--font-jetbrains-mono), monospace",
    fontSize: "clamp(8px, 1.15vmin, 11px)",
    fontWeight: 600,
  };

  return (
    <>
      <div
        className={cx(
          "overflow-hidden rounded-[10px] shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_30px_70px_-30px_rgb(0_0_0/0.9)]",
          className,
        )}
      >
        <Chessboard
          options={{
            id,
            position: fen,
            pieces: PIECES,
            boardOrientation: orientation,
            darkSquareStyle: { backgroundColor: theme.dark },
            lightSquareStyle: { backgroundColor: theme.light },
            darkSquareNotationStyle: { ...notation, color: theme.light },
            lightSquareNotationStyle: { ...notation, color: theme.dark },
            squareStyles,
            dropSquareStyle: { boxShadow: DROP_TARGET },
            animationDurationInMs: 170,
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
