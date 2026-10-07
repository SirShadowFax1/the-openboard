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

/**
 * How a finished game reads: a short label for lists ("Checkmate"), the result ("White wins",
 * "Draw") and how it was reached ("by checkmate").
 */
export function describeEnding(ending: Ending, winner: Color | null): { label: string; title: string; subtitle: string } {
  const title = winner ? `${COLOR_NAME[winner]} wins` : "Draw";
  switch (ending) {
    case "checkmate":
      return { label: "Checkmate", title, subtitle: "by checkmate" };
    case "resignation":
      return { label: "Resignation", title, subtitle: "by resignation" };
    case "timeout":
      return winner
        ? { label: "Timeout", title, subtitle: "on time" }
        : { label: "Timeout", title, subtitle: "timeout vs insufficient material" };
    case "agreement":
      return { label: "Draw agreed", title, subtitle: "by agreement" };
    case "stalemate":
      return { label: "Stalemate", title, subtitle: "by stalemate" };
    case "threefold":
      return { label: "Repetition", title, subtitle: "by threefold repetition" };
    case "insufficient":
      return { label: "Insufficient material", title, subtitle: "by insufficient material" };
    case "fifty":
      return { label: "Fifty-move rule", title, subtitle: "by the fifty-move rule" };
  }
}

/** "1–0", "0–1" or "½–½". */
export function scoreLine(winner: Color | null): string {
  return winner === "w" ? "1–0" : winner === "b" ? "0–1" : "½–½";
}
