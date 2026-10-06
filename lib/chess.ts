import type { Chess, Color, PieceSymbol, Square } from "chess.js";

export type MoveInput = { from: Square; to: Square; promotion?: PieceSymbol };

export const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export const COLOR_NAME: Record<Color, "White" | "Black"> = { w: "White", b: "Black" };

export function findKing(game: Chess, color: Color): Square | null {
  for (const row of game.board()) {
    for (const cell of row) {
      if (cell && cell.type === "k" && cell.color === color) return cell.square;
    }
  }
  return null;
}

/** White's material minus Black's, in pawns. */
export function materialBalance(game: Chess): number {
  let balance = 0;
  for (const row of game.board()) {
    for (const cell of row) {
      if (cell) balance += (cell.color === "w" ? 1 : -1) * PIECE_VALUES[cell.type];
    }
  }
  return balance;
}

/** Pieces each side has lost, most valuable first. */
export function capturedPieces(game: Chess): Record<Color, PieceSymbol[]> {
  const lost: Record<Color, PieceSymbol[]> = { w: [], b: [] };
  for (const move of game.history({ verbose: true })) {
    if (move.captured) lost[move.color === "w" ? "b" : "w"].push(move.captured);
  }
  const byValue = (a: PieceSymbol, b: PieceSymbol) => PIECE_VALUES[b] - PIECE_VALUES[a];
  lost.w.sort(byValue);
  lost.b.sort(byValue);
  return lost;
}

/** How a game ended (public.games.termination). */
export type Ending =
  | "checkmate"
  | "resignation"
  | "timeout"
  | "agreement"
  | "stalemate"
  | "threefold"
  | "insufficient"
  | "fifty";

/** The herald's proclamation: a short label, a headline and a subline. */
export function proclaim(ending: Ending, winner: Color | null): { label: string; title: string; subtitle: string } {
  const claims = winner ? `${COLOR_NAME[winner]} takes the realm` : "";
  switch (ending) {
    case "checkmate":
      return { label: "Checkmate", title: "The crown falls", subtitle: claims };
    case "resignation":
      return { label: "Resignation", title: "The sword is laid down", subtitle: claims };
    case "timeout":
      return winner
        ? { label: "Time forfeit", title: "The sands run out", subtitle: claims }
        : { label: "Time forfeit · drawn", title: "The sands run out", subtitle: "Neither side can mate" };
    case "agreement":
      return { label: "Draw agreed", title: "A peace is sworn", subtitle: "Drawn by agreement" };
    case "stalemate":
      return { label: "Stalemate", title: "A hollow throne", subtitle: "Neither house may rule" };
    case "threefold":
      return { label: "Repetition", title: "The wheel turns thrice", subtitle: "Drawn by repetition" };
    case "insufficient":
      return { label: "Insufficient material", title: "Swords too few", subtitle: "Neither side can mate" };
    case "fifty":
      return { label: "Fifty-move rule", title: "The long truce", subtitle: "Drawn by the fifty-move rule" };
  }
}

/** "1–0", "0–1" or "½–½". */
export function scoreLine(winner: Color | null): string {
  return winner === "w" ? "1–0" : winner === "b" ? "0–1" : "½–½";
}
