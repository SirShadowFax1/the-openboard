import { Chess, type PieceSymbol, type Square } from "chess.js";
import type { MoveInput } from "@/lib/chess";
import { getCourtTitle } from "@/lib/titles";

export type Side = "white" | "black";
export type GameStatus = "waiting" | "active" | "finished" | "aborted";
export type Termination =
  | "checkmate"
  | "resignation"
  | "timeout"
  | "stalemate"
  | "insufficient"
  | "threefold"
  | "fifty"
  | "agreement";

/** Row shape of public.games (supabase/schema.sql). */
export type GameRow = {
  id: string;
  created_by: string | null;
  white_id: string | null;
  black_id: string | null;
  time_control: number;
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
  "id, created_by, white_id, black_id, time_control, status, fen, moves_uci, moves_san, white_ms, black_ms, " +
  "turn_started_at, draw_offer, result, termination, pgn, white_rating_before, white_rating_after, white_elo_delta, " +
  "black_rating_before, black_rating_after, black_elo_delta, version, created_at, started_at, ended_at";

export const TIME_CONTROLS = [
  { seconds: 180, name: "Blitz", minutes: 3 },
  { seconds: 300, name: "Rapid", minutes: 5 },
  { seconds: 600, name: "Classical", minutes: 10 },
] as const;

export function timeControlLabel(seconds: number): string {
  const tc = TIME_CONTROLS.find((t) => t.seconds === seconds);
  return tc ? `${tc.minutes} min ${tc.name}` : `${Math.round(seconds / 60)} min`;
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

const SIDE_NAME: Record<Side, string> = { white: "White", black: "Black" };

/** Royal headline for a finished online game. */
export function describeResult(row: Pick<GameRow, "result" | "termination">): { title: string; subtitle: string } {
  const winner = row.result === "white" || row.result === "black" ? SIDE_NAME[row.result] : null;
  const loser = row.result === "white" ? "Black" : row.result === "black" ? "White" : null;
  switch (row.termination) {
    case "checkmate":
      return { title: "The Crown Falls", subtitle: `${winner} Claims the Realm` };
    case "resignation":
      return { title: "The Sword Is Laid Down", subtitle: `${loser} Yields — ${winner} Claims the Realm` };
    case "timeout":
      return winner
        ? { title: "The Sands Have Run Out", subtitle: `${loser}'s Hourglass Is Empty — ${winner} Claims the Realm` }
        : { title: "The Sands Have Run Out", subtitle: "A Truce: No Strength Remains to Take the Crown" };
    case "agreement":
      return { title: "A Peace Is Sworn", subtitle: "Draw by Agreement" };
    case "stalemate":
      return { title: "A Hollow Throne", subtitle: "Stalemate: Neither House May Rule" };
    case "threefold":
      return { title: "The Wheel Turns Thrice", subtitle: "Draw by Threefold Repetition" };
    case "insufficient":
      return { title: "Swords Too Few", subtitle: "Draw by Insufficient Material" };
    case "fifty":
      return { title: "The Long Truce", subtitle: "Draw by the Fifty-Move Rule" };
    default:
      return { title: "The Battle Is Ended", subtitle: "" };
  }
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
