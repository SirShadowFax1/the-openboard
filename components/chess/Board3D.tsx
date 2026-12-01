"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import type { Chess, Color, PieceSymbol, Square } from "chess.js";
import { Canvas } from "@react-three/fiber";
import { BOARD_THEMES, type BoardTheme } from "@/lib/board-theme";
import { findKing, type MoveInput } from "@/lib/chess";
import { cx } from "@/lib/ui";
import { loadStaunton } from "./board3d/models";
import Scene from "./board3d/Scene";
import { trackPieces } from "./board3d/track";
import PromotionModal from "./PromotionModal";

type Board3DProps = {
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

// This chunk only loads when the 3D view is chosen, so start fetching the sculpted pieces right away.
if (typeof window !== "undefined") void loadStaunton();

const SMALL_QUERY = "(max-width: 640px)";

function subscribeSmall(callback: () => void) {
  const query = window.matchMedia(SMALL_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

/** Phones render at a lower pixel ratio to stay smooth. */
function useSmallScreen(): boolean {
  return useSyncExternalStore(
    subscribeSmall,
    () => window.matchMedia(SMALL_QUERY).matches,
    () => false,
  );
}

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReduced(callback: () => void) {
  const query = window.matchMedia(REDUCED_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false,
  );
}

function describe(game: Chess): string {
  const mover = game.turn() === "w" ? "White" : "Black";
  if (game.isCheckmate()) return `3D board, checkmate, ${mover === "White" ? "Black" : "White"} wins`;
  if (game.isDraw()) return "3D board, draw";
  return `3D board, ${mover} to move${game.inCheck() ? ", in check" : ""}`;
}

/**
 * The 3D board: same contract as `ChessBoardView`. Click a piece, then a highlighted square.
 * Drag a piece (or tap it, then tap a square) to move. Drag empty space or right-drag to orbit; double-click resets the view.
 */
export default function Board3D({
  id,
  game,
  orientation = "white",
  movableColor,
  onMove,
  theme = BOARD_THEMES[0],
  className,
}: Board3DProps) {
  const fen = game.fen();
  const plies = game.history().length;
  const reduced = usePrefersReducedMotion();
  const small = useSmallScreen();
  const [selection, setSelection] = useState<{ fen: string; square: Square } | null>(null);
  const [promotion, setPromotion] = useState<{ fen: string; from: Square; to: Square } | null>(null);
  const selected = selection?.fen === fen ? selection.square : null;
  const pendingPromotion = promotion?.fen === fen ? promotion : null;

  const turn = game.turn();
  const canMove =
    !!onMove && movableColor !== null && movableColor === turn && !game.isGameOver() && !pendingPromotion;

  // `fen` and `plies` stand in for the (mutable) game's state.
  const pieces = useMemo(() => trackPieces(game), [game, fen, plies]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastMove = useMemo(() => game.history({ verbose: true }).at(-1) ?? null, [game, fen, plies]); // eslint-disable-line react-hooks/exhaustive-deps
  const legalMoves = useMemo(
    () => (selected && canMove ? game.moves({ square: selected, verbose: true }) : []),
    [game, fen, selected, canMove], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const targets = useMemo(() => legalMoves.map((m) => ({ square: m.to, capture: m.isCapture() })), [legalMoves]);
  const checkSquare = game.inCheck() ? findKing(game, turn) : null;

  function attemptMove(from: Square, to: Square) {
    if (!canMove || !onMove) return;
    const candidates = game.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (candidates.length === 0) return;
    setSelection(null);
    if (candidates.some((m) => m.isPromotion())) {
      setPromotion({ fen, from, to });
      return;
    }
    onMove({ from, to });
  }

  function handlePromotion(piece: PieceSymbol) {
    if (!pendingPromotion || !onMove) return;
    setPromotion(null);
    onMove({ from: pendingPromotion.from, to: pendingPromotion.to, promotion: piece });
  }

  function handleSquare(sq: Square) {
    if (!canMove) return;
    if (selected && legalMoves.some((m) => m.to === sq)) {
      attemptMove(selected, sq);
      return;
    }
    const piece = game.get(sq);
    if (piece && piece.color === turn && sq !== selected) setSelection({ fen, square: sq });
    else setSelection(null);
  }

  return (
    <>
      <div
        id={id}
        role="group"
        aria-label={describe(game)}
        className={cx(
          "relative aspect-square w-full overflow-hidden rounded-[10px] bg-[radial-gradient(ellipse_at_50%_58%,var(--color-raised),var(--color-night)_78%)] shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_30px_70px_-30px_rgb(0_0_0/0.9)]",
          className,
        )}
      >
        <Canvas
          frameloop="demand"
          dpr={[1, small ? 1.5 : 2]}
          shadows="soft"
          camera={{ fov: 27, near: 8, far: 70, position: [0, 15, 18] }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          style={{ position: "absolute", inset: 0 }}
        >
          <Scene
            pieces={pieces}
            theme={theme}
            orientation={orientation}
            turn={turn}
            selected={selected}
            targets={targets}
            lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
            checkSquare={checkSquare}
            canMove={canMove}
            reduced={reduced}
            onSquare={handleSquare}
          />
        </Canvas>
        <p className="sr-only">The 2D board is also available: use the 2D board control to switch.</p>
      </div>
      {pendingPromotion && (
        <PromotionModal color={turn} onSelect={handlePromotion} onCancel={() => setPromotion(null)} />
      )}
    </>
  );
}
