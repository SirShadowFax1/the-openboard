import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";

export type MoveInput = { from: Square; to: Square; promotion?: PieceSymbol };

export type Outcome =
  | { kind: "checkmate"; winner: Color }
  | { kind: "stalemate" }
  | { kind: "threefold" }
  | { kind: "insufficient" }
  | { kind: "fifty" };

export const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// U+FE0E forces text (not emoji) presentation, notably for the black pawn.
const GLYPHS: Record<PieceSymbol, string> = {
  k: "♚︎",
  q: "♛︎",
  r: "♜︎",
  b: "♝︎",
  n: "♞︎",
  p: "♟︎",
};

export function pieceGlyph(piece: PieceSymbol): string {
  return GLYPHS[piece];
}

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

export function describeOutcome(outcome: Outcome, moveCount: number): {
  title: string;
  subtitle: string;
  body: string;
} {
  switch (outcome.kind) {
    case "checkmate": {
      const winner = COLOR_NAME[outcome.winner];
      const loser = COLOR_NAME[outcome.winner === "w" ? "b" : "w"];
      return {
        title: "The Crown Falls",
        subtitle: `${winner} Claims the Realm`,
        body: `The ${loser} king stands surrounded with nowhere left to flee. After ${moveCount} moves of war, let the heralds proclaim the victory of House ${winner}.`,
      };
    }
    case "stalemate":
      return {
        title: "A Hollow Throne",
        subtitle: "Stalemate: Neither House May Rule",
        body: "The king is not threatened, yet cannot take a single step. The war ends with no victor, and the realm is left in an uneasy peace.",
      };
    case "threefold":
      return {
        title: "The Wheel Turns Thrice",
        subtitle: "Draw by Threefold Repetition",
        body: "The same field of battle has returned three times. The chroniclers declare the struggle undecided.",
      };
    case "insufficient":
      return {
        title: "Swords Too Few",
        subtitle: "Draw by Insufficient Material",
        body: "Neither army retains the strength to take the enemy crown. The banners are lowered and a truce is sworn.",
      };
    case "fifty":
      return {
        title: "The Long Truce",
        subtitle: "Draw by the Fifty-Move Rule",
        body: "Fifty moves have passed without a pawn advanced or a soldier fallen. Weary of the stalemate, both houses lay down their arms.",
      };
  }
}
