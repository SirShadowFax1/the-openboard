"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type { Chess, Color, PieceSymbol, Square } from "chess.js";
import { Chessboard, type PieceDropHandlerArgs, type PieceHandlerArgs, type SquareHandlerArgs } from "react-chessboard";
import { findKing, type MoveInput } from "@/lib/chess";
import { PIECES } from "./pieces";
import PromotionModal from "./PromotionModal";

const WALNUT = "#5a3d28";
const MAPLE = "#d7ba8d";

const LAST_MOVE = "rgb(196 160 96 / 0.34)";
const SELECTED_FILL = "rgb(236 229 214 / 0.14)";
const SELECTED_RING = "inset 0 0 0 2px rgb(196 165 112 / 0.9)";
const MOVE_DOT = "radial-gradient(circle, rgb(22 16 11 / 0.3) 0 15%, transparent 16.5%)";
const CAPTURE_RING = "radial-gradient(circle, transparent 0 67%, rgb(22 16 11 / 0.32) 68.5% 80%, transparent 81.5%)";
const CHECK = "radial-gradient(circle, rgb(170 64 52 / 0.9) 0%, rgb(164 72 62 / 0.45) 38%, transparent 72%)";
const DROP_TARGET = "inset 0 0 0 2px rgb(236 229 214 / 0.55)";

type ChessBoardViewProps = {
  id: string;
  /** Current game, including history (for the last-move highlight). */
  game: Chess;
  orientation?: "white" | "black";
  /** The side the viewer may move right now, or null for a view-only board. */
  movableColor: Color | null;
  /** Called with a move already checked against `game`'s legal moves. */
  onMove?: (move: MoveInput) => void;
  className?: string;
};

/**
 * A walnut-and-maple board in an ebony frame: drag or click to move, legal-move hints,
 * last-move and check highlights, coordinates in the margin, and the promotion picker.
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
    addStyle(lastMove.from, { backgroundColor: LAST_MOVE });
    addStyle(lastMove.to, { backgroundColor: LAST_MOVE });
  }
  if (game.inCheck()) {
    const king = findKing(game, turn);
    if (king) addStyle(king, { backgroundImage: CHECK });
  }
  if (selected) addStyle(selected, { backgroundColor: SELECTED_FILL, boxShadow: SELECTED_RING });
  for (const m of legalTargets) {
    addStyle(m.to, { backgroundImage: m.isCapture() ? CAPTURE_RING : MOVE_DOT, cursor: "pointer" });
  }

  const files = orientation === "white" ? "abcdefgh" : "hgfedcba";
  const ranks = orientation === "white" ? "87654321" : "12345678";

  return (
    <>
      <div className={`board-frame ${className}`}>
        <div className="board-inlay">
          <Chessboard
            options={{
              id,
              position: fen,
              pieces: PIECES,
              boardOrientation: orientation,
              showNotation: false,
              darkSquareStyle: { backgroundColor: WALNUT },
              lightSquareStyle: { backgroundColor: MAPLE },
              squareStyles,
              dropSquareStyle: { boxShadow: DROP_TARGET },
              animationDurationInMs: 180,
              allowDragging: canMove,
              canDragPiece: ({ piece }: PieceHandlerArgs) => piece.pieceType[0] === turn,
              onPieceDrag: ({ square }: PieceHandlerArgs) =>
                setSelection(square ? { fen, square: square as Square } : null),
              onPieceDrop: handlePieceDrop,
              onSquareClick: handleSquareClick,
            }}
          />
        </div>
        <div
          className="board-coordinates pointer-events-none absolute bottom-0 left-[3.6%] right-[3.6%] flex h-[3.6%] items-center"
          aria-hidden="true"
        >
          {[...files].map((f) => (
            <span key={f} className="flex-1 text-center">
              {f}
            </span>
          ))}
        </div>
        <div
          className="board-coordinates pointer-events-none absolute bottom-[3.6%] left-0 top-[3.6%] flex w-[3.6%] flex-col"
          aria-hidden="true"
        >
          {[...ranks].map((r) => (
            <span key={r} className="flex flex-1 items-center justify-center">
              {r}
            </span>
          ))}
        </div>
      </div>
      {pendingPromotion && (
        <PromotionModal color={turn} onSelect={handlePromotion} onCancel={() => setPromotion(null)} />
      )}
    </>
  );
}
