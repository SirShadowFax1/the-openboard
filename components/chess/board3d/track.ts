import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";

export type TrackedPiece = {
  /** Stable for the whole game, so a piece can glide from square to square. */
  id: number;
  type: PieceSymbol;
  color: Color;
  /** Current square, or the square it was captured on. */
  square: Square;
  alive: boolean;
};

/**
 * Replays a game's history so every piece keeps one identity from the first move to the last
 * (castling moves the rook, en passant removes a pawn from another square, promotion changes a type).
 */
export function trackPieces(game: Chess): TrackedPiece[] {
  const startFen = game.getHeaders().FEN;
  const replay = startFen ? new Chess(startFen) : new Chess();
  const pieces: TrackedPiece[] = [];
  const at = new Map<Square, number>();

  for (const row of replay.board()) {
    for (const cell of row) {
      if (!cell) continue;
      at.set(cell.square, pieces.length);
      pieces.push({ id: pieces.length, type: cell.type, color: cell.color, square: cell.square, alive: true });
    }
  }

  for (const m of game.history({ verbose: true })) {
    if (m.isCapture() || m.isEnPassant()) {
      const victimSquare = m.isEnPassant() ? (`${m.to[0]}${m.from[1]}` as Square) : m.to;
      const victim = at.get(victimSquare);
      if (victim !== undefined) pieces[victim].alive = false;
      at.delete(victimSquare);
    }
    const mover = at.get(m.from);
    if (mover === undefined) continue;
    at.delete(m.from);
    at.set(m.to, mover);
    pieces[mover].square = m.to;
    if (m.promotion) pieces[mover].type = m.promotion;

    if (m.isKingsideCastle() || m.isQueensideCastle()) {
      const rank = m.from[1];
      const rookFrom = (m.isKingsideCastle() ? `h${rank}` : `a${rank}`) as Square;
      const rookTo = (m.isKingsideCastle() ? `f${rank}` : `d${rank}`) as Square;
      const rook = at.get(rookFrom);
      if (rook !== undefined) {
        at.delete(rookFrom);
        at.set(rookTo, rook);
        pieces[rook].square = rookTo;
      }
    }
  }
  return pieces;
}
