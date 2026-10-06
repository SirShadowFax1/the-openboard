/**
 * Elo rating rules for The OpenBoard (see CLAUDE.md "Rating Rules").
 * Pure functions only, so they can be unit-tested and mirrored in SQL (supabase/schema.sql).
 */

export const BASE_RATING = 800;
export const RATING_FLOOR = 100;
export const PROVISIONAL_GAMES = 10;
export const K_PROVISIONAL = 40;
export const K_ESTABLISHED = 32;

/** Score from one player's point of view. */
export type GameScore = 1 | 0.5 | 0;

export type GameResult = "white" | "black" | "draw";

export type RatedPlayer = {
  rating: number;
  /** Rated games played BEFORE the game being rated. */
  gamesPlayed: number;
};

/** K = 40 for fewer than 10 rated games, 32 thereafter. */
export function kFactor(gamesPlayed: number): number {
  return gamesPlayed < PROVISIONAL_GAMES ? K_PROVISIONAL : K_ESTABLISHED;
}

/** Expected score of a player rated `rating` against `opponentRating`. */
export function expectedScore(rating: number, opponentRating: number): number {
  return 1 / (1 + 10 ** ((opponentRating - rating) / 400));
}

/** New rating after one game, rounded and clamped to the floor. */
export function newRating(player: RatedPlayer, opponentRating: number, score: GameScore): number {
  const k = kFactor(player.gamesPlayed);
  const updated = Math.round(player.rating + k * (score - expectedScore(player.rating, opponentRating)));
  return Math.max(RATING_FLOOR, updated);
}

/**
 * Rate a finished game for both players. Each side uses its own K-factor,
 * so the changes are not necessarily zero-sum.
 */
export function rateGame(
  white: RatedPlayer,
  black: RatedPlayer,
  result: GameResult,
): { white: { rating: number; delta: number }; black: { rating: number; delta: number } } {
  const whiteScore: GameScore = result === "white" ? 1 : result === "draw" ? 0.5 : 0;
  const blackScore = (1 - whiteScore) as GameScore;
  const whiteRating = newRating(white, black.rating, whiteScore);
  const blackRating = newRating(black, white.rating, blackScore);
  return {
    white: { rating: whiteRating, delta: whiteRating - white.rating },
    black: { rating: blackRating, delta: blackRating - black.rating },
  };
}
