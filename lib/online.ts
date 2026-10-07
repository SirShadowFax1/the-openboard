import type { SupabaseClient } from "@supabase/supabase-js";
import { Chess, type PieceSymbol, type Square } from "chess.js";
import { describeEnding, type Ending, type MoveInput } from "@/lib/chess";
import { getCourtTitle } from "@/lib/titles";

export type Side = "white" | "black";
export type GameStatus = "waiting" | "active" | "finished" | "aborted";
export type Termination = Ending;
export type GameSource = "queue" | "challenge";

/** Row shape of public.games (supabase/schema.sql). */
export type GameRow = {
  id: string;
  created_by: string | null;
  white_id: string | null;
  black_id: string | null;
  time_control: number;
  /** How the game was made: paired by the queue, or an accepted challenge. */
  source: GameSource;
  status: GameStatus;
  fen: string;
  moves_uci: string[];
  moves_san: string[];
  white_ms: number;
  black_ms: number;
  turn_started_at: string | null;
  draw_offer: Side | null;
  result: Side | "draw" | null;
  termination: Termination | null;
  pgn: string | null;
  white_rating_before: number | null;
  white_rating_after: number | null;
  white_elo_delta: number | null;
  black_rating_before: number | null;
  black_rating_after: number | null;
  black_elo_delta: number | null;
  version: number;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
};

export type PlayerInfo = { id: string; username: string; rating: number };

/** Columns the client reads (everything except the internal repetition keys). */
export const GAME_COLUMNS =
  "id, created_by, white_id, black_id, time_control, source, status, fen, moves_uci, moves_san, white_ms, black_ms, " +
  "turn_started_at, draw_offer, result, termination, pgn, white_rating_before, white_rating_after, white_elo_delta, " +
  "black_rating_before, black_rating_after, black_elo_delta, version, created_at, started_at, ended_at";

/** The clocks on offer, all without increment. Mirrors the checks in supabase/schema.sql. */
export const TIME_CONTROLS = [
  { seconds: 60, name: "Bullet", minutes: 1 },
  { seconds: 180, name: "Blitz", minutes: 3 },
  { seconds: 300, name: "Blitz", minutes: 5 },
  { seconds: 600, name: "Rapid", minutes: 10 },
  { seconds: 900, name: "Rapid", minutes: 15 },
] as const;

export type TimeControl = (typeof TIME_CONTROLS)[number];
export type TimeControlSeconds = TimeControl["seconds"];

export const DEFAULT_TIME_CONTROL: TimeControlSeconds = 300;

export function isTimeControl(seconds: number): seconds is TimeControlSeconds {
  return TIME_CONTROLS.some((t) => t.seconds === seconds);
}

/** "5+0". */
export function clockLabel(seconds: number): string {
  return `${Math.round(seconds / 60)}+0`;
}

/** "Blitz 5+0". */
export function timeControlLabel(seconds: number): string {
  const tc = TIME_CONTROLS.find((t) => t.seconds === seconds);
  return tc ? `${tc.name} ${clockLabel(seconds)}` : clockLabel(seconds);
}

/** Seconds each side has to make their first move before the game is called off. */
export const FIRST_MOVE_SECONDS = 30;

/** A game in progress, for the gallery lists. */
export type LiveGame = {
  id: string;
  time_control: number;
  moves_uci: string[];
  white: PlayerInfo | null;
  black: PlayerInfo | null;
};

const LIVE_GAME_COLUMNS =
  "id, time_control, moves_uci, " +
  "white:profiles!games_white_id_fkey(id, username, rating), black:profiles!games_black_id_fkey(id, username, rating)";

/**
 * Games in progress from the last day (anything older is almost certainly abandoned).
 * Works with the browser or the server Supabase client. Null if the query failed.
 */
export async function loadLiveGames(supabase: SupabaseClient, limit = 8): Promise<LiveGame[] | null> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from("games")
    .select(LIVE_GAME_COLUMNS)
    .eq("status", "active")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data as unknown as LiveGame[] | null) ?? null;
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uciToMove(uci: string): MoveInput {
  return {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: (uci[4] as PieceSymbol | undefined) || undefined,
  };
}

export function moveToUci(move: MoveInput): string {
  return move.from + move.to + (move.promotion ?? "");
}

/** Replay UCI moves from the starting position. Throws on an illegal move. */
export function buildGameFromUci(moves: readonly string[]): Chess {
  const game = new Chess();
  for (const uci of moves) game.move(uciToMove(uci));
  return game;
}

export function seatOf(row: Pick<GameRow, "white_id" | "black_id">, userId: string | null): Side | null {
  if (!userId) return null;
  if (row.white_id === userId) return "white";
  if (row.black_id === userId) return "black";
  return null;
}

export function otherSide(side: Side): Side {
  return side === "white" ? "black" : "white";
}

/** "4:59", or "9.4" in the last ten seconds. */
export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10_000) return (Math.floor(clamped / 100) / 10).toFixed(1);
  const totalSeconds = Math.ceil(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/** The winner as a chess.js colour, or null for a draw or an unfinished game. */
export function winnerColor(row: Pick<GameRow, "result">): "w" | "b" | null {
  return row.result === "white" ? "w" : row.result === "black" ? "b" : null;
}

/** How a finished online game reads (see describeEnding). */
export function describeResult(row: Pick<GameRow, "result" | "termination">): {
  label: string;
  title: string;
  subtitle: string;
} {
  if (!row.termination) return { label: "Finished", title: "Game over", subtitle: "" };
  return describeEnding(row.termination, winnerColor(row));
}

export type Payout = {
  side: Side;
  before: number;
  after: number;
  delta: number;
  /** Set when the court title changed. */
  titleChange: { from: string; to: string; promoted: boolean } | null;
};

export function payoutFor(row: GameRow, side: Side): Payout | null {
  const before = side === "white" ? row.white_rating_before : row.black_rating_before;
  const after = side === "white" ? row.white_rating_after : row.black_rating_after;
  if (before === null || after === null) return null;
  const from = getCourtTitle(before).name;
  const to = getCourtTitle(after).name;
  return {
    side,
    before,
    after,
    delta: after - before,
    titleChange: from === to ? null : { from, to, promoted: after > before },
  };
}
