/**
 * Pure helpers for the leaderboard and public player pages: ranking, rating history and
 * head-to-head records. No framework imports, so they stay easy to test.
 */
import { BASE_RATING } from "@/lib/rating";

/** A leaderboard row: the public columns of public.profiles. */
export type BoardRow = {
  id: string;
  username: string;
  rating: number;
  games_played: number;
  wins: number;
  losses: number;
  draws: number;
};

export const BOARD_COLUMNS = "id, username, rating, games_played, wins, losses, draws";
export const BOARD_LIMIT = 100;

/** Usernames are 3 to 20 letters, digits or underscores (profiles_username_format). */
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

/** Escape `\`, `%` and `_` so a username can be matched exactly with ILIKE. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => "\\" + c);
}

export function winRate(p: Pick<BoardRow, "games_played" | "wins">): number | null {
  return p.games_played ? Math.round((p.wins / p.games_played) * 100) : null;
}

/** Elo change as text, with a true minus sign. */
export function formatDelta(delta: number): string {
  return delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : "±0";
}

export type Outcome = "win" | "loss" | "draw";

/** One finished game as the player page reads it. */
export type PlayerGame = {
  id: string;
  result: "white" | "black" | "draw";
  termination: string;
  time_control: number;
  white_id: string | null;
  black_id: string | null;
  white_rating_after: number | null;
  black_rating_after: number | null;
  white_elo_delta: number | null;
  black_elo_delta: number | null;
  ended_at: string | null;
  white: { username: string } | null;
  black: { username: string } | null;
};

export const PLAYER_GAME_COLUMNS =
  "id, result, termination, time_control, white_id, black_id, white_rating_after, black_rating_after, " +
  "white_elo_delta, black_elo_delta, ended_at, " +
  "white:profiles!games_white_id_fkey(username), black:profiles!games_black_id_fkey(username)";

export function outcomeFor(game: Pick<PlayerGame, "result" | "white_id">, playerId: string): Outcome {
  if (game.result === "draw") return "draw";
  return (game.result === "white") === (game.white_id === playerId) ? "win" : "loss";
}

/** The other player's id and username in a game. */
export function opponentOf(game: PlayerGame, playerId: string): { id: string | null; username: string } {
  const asWhite = game.white_id === playerId;
  return {
    id: asWhite ? game.black_id : game.white_id,
    username: (asWhite ? game.black?.username : game.white?.username) ?? "Unknown",
  };
}

export type RatingPoint = {
  rating: number;
  /** ISO time the game ended, or null for the starting point. */
  at: string | null;
  opponent: string | null;
  outcome: Outcome | null;
  delta: number | null;
};

/** Rating after each finished game, oldest first, beginning at the starting rating. */
export function buildRatingSeries(gamesOldestFirst: readonly PlayerGame[], playerId: string): RatingPoint[] {
  const points: RatingPoint[] = [{ rating: BASE_RATING, at: null, opponent: null, outcome: null, delta: null }];
  for (const g of gamesOldestFirst) {
    const asWhite = g.white_id === playerId;
    const after = asWhite ? g.white_rating_after : g.black_rating_after;
    if (after === null) continue;
    points.push({
      rating: after,
      at: g.ended_at,
      opponent: opponentOf(g, playerId).username,
      outcome: outcomeFor(g, playerId),
      delta: asWhite ? g.white_elo_delta : g.black_elo_delta,
    });
  }
  return points;
}

export type HeadToHead = { wins: number; losses: number; draws: number; total: number };

/** The player's record against one opponent, or null when they have never played. */
export function headToHead(games: readonly PlayerGame[], playerId: string, opponentId: string): HeadToHead | null {
  const record = { wins: 0, losses: 0, draws: 0, total: 0 };
  for (const g of games) {
    if (opponentOf(g, playerId).id !== opponentId) continue;
    const o = outcomeFor(g, playerId);
    record.total += 1;
    if (o === "win") record.wins += 1;
    else if (o === "loss") record.losses += 1;
    else record.draws += 1;
  }
  return record.total > 0 ? record : null;
}

/** Round the chart's rating range out to tidy bounds with at least `minSpan` between them. */
export function niceRange(values: readonly number[], minSpan = 100, step = 50): [number, number] {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  }
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}
