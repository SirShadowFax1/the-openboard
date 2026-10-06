import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";

export type MoveInput = { from: Square; to: Square; promotion?: PieceSymbol };

export type Outcome =
  | { kind: "checkmate"; winner: Color }
  | { kind: "stalemate" }
  | { kind: "threefold" }
  | { kind: "insufficient" }
  | { kind: "fifty" };

export const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export const COLOR_NAME: Record<Color, "White" | "Black"> = { w: "White", b: "Black" };

/** Rebuild a game by replaying moves, so the move list is the only state we keep. */
export function buildGame(moves: MoveInput[]): Chess {
  const game = new Chess();
  for (const move of moves) game.move(move);
  return game;
}

export function getOutcome(game: Chess): Outcome | null {
  if (game.isCheckmate()) return { kind: "checkmate", winner: game.turn() === "w" ? "b" : "w" };
  if (game.isStalemate()) return { kind: "stalemate" };
  if (game.isInsufficientMaterial()) return { kind: "insufficient" };
  if (game.isThreefoldRepetition()) return { kind: "threefold" };
  if (game.isDrawByFiftyMoves()) return { kind: "fifty" };
  return null;
}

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

/** How a game ended. Local games use the board-derived subset; online games add the rest. */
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
  const claims = winner ? `${COLOR_NAME[winner]} Claims the Realm` : "";
  switch (ending) {
    case "checkmate":
      return { label: "Checkmate", title: "The Crown Falls", subtitle: claims };
    case "resignation":
      return { label: "Resignation", title: "The Sword Is Laid Down", subtitle: claims };
    case "timeout":
      return winner
        ? { label: "Time forfeit", title: "The Sands Run Out", subtitle: claims }
        : { label: "Time forfeit · drawn", title: "The Sands Run Out", subtitle: "Neither Side Can Mate" };
    case "agreement":
      return { label: "Draw agreed", title: "A Peace Is Sworn", subtitle: "Drawn by Agreement" };
    case "stalemate":
      return { label: "Stalemate", title: "A Hollow Throne", subtitle: "Neither House May Rule" };
    case "threefold":
      return { label: "Repetition", title: "The Wheel Turns Thrice", subtitle: "Drawn by Repetition" };
    case "insufficient":
      return { label: "Insufficient material", title: "Swords Too Few", subtitle: "Neither Side Can Mate" };
    case "fifty":
      return { label: "Fifty-move rule", title: "The Long Truce", subtitle: "Drawn by the Fifty-Move Rule" };
  }
}

/** "1–0", "0–1" or "½–½". */
export function scoreLine(winner: Color | null): string {
  return winner === "w" ? "1–0" : winner === "b" ? "0–1" : "½–½";
}

/** Proclamation for the end of a local game, with a one-line note. */
export function describeOutcome(outcome: Outcome, moveCount: number): {
  label: string;
  title: string;
  subtitle: string;
  note: string;
} {
  const winner = outcome.kind === "checkmate" ? outcome.winner : null;
  const moves = `${moveCount} move${moveCount === 1 ? "" : "s"}`;
  return {
    ...proclaim(outcome.kind, winner),
    note: outcome.kind === "checkmate" ? `Checkmate in ${moves}.` : `Drawn after ${moves}.`,
  };
}

/** Short status for the rail, e.g. "Checkmate · White wins". */
export function outcomeLine(outcome: Outcome): string {
  if (outcome.kind === "checkmate") return `Checkmate · ${COLOR_NAME[outcome.winner]} wins`;
  return proclaim(outcome.kind, null).label;
}
