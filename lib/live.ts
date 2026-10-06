/**
 * Types and pure helpers for the live club: presence, the matchmaking queue, friends and
 * challenges. The stateful side lives in components/live/LiveProvider.tsx.
 */
import type { PlayerInfo } from "@/lib/online";

/** What a signed-in player is doing, as shared on the presence channel. */
export type Activity = "online" | "searching" | "playing";

/** What each open tab shares on the club presence channel. */
export type PresencePayload = {
  username: string;
  rating: number;
  status: Activity;
  /** The game being played, so friends can watch it. */
  game: string | null;
};

export type OnlinePlayer = PresencePayload & { id: string };

/** A player as seen from the presence channel. */
export type PresenceStatus = Activity | "offline";

export function presenceOf(online: Record<string, OnlinePlayer>, id: string): PresenceStatus {
  return online[id]?.status ?? "offline";
}

export const PRESENCE_LABEL: Record<PresenceStatus, string> = {
  online: "Online",
  searching: "Looking for a game",
  playing: "Playing",
  offline: "Offline",
};

const PRESENCE_ORDER: Record<PresenceStatus, number> = { online: 0, searching: 1, playing: 2, offline: 3 };

/** Friends to show: available first, then busy, then offline; A to Z within each. */
export function byPresence<T extends PlayerInfo>(players: readonly T[], online: Record<string, OnlinePlayer>): T[] {
  return [...players].sort(
    (a, b) =>
      PRESENCE_ORDER[presenceOf(online, a.id)] - PRESENCE_ORDER[presenceOf(online, b.id)] ||
      a.username.localeCompare(b.username, undefined, { sensitivity: "base" }),
  );
}

/** The presence channel every signed-in member joins (private: members only). */
export const PRESENCE_TOPIC = "club:presence";

const ACTIVITY_RANK: Record<Activity, number> = { online: 0, searching: 1, playing: 2 };

/**
 * One entry per player from a presence state keyed by user id. A player with several tabs
 * open is shown by their busiest tab: playing beats searching beats online.
 */
export function mergePresence(state: Record<string, PresencePayload[]>): Record<string, OnlinePlayer> {
  const players: Record<string, OnlinePlayer> = {};
  for (const [id, metas] of Object.entries(state)) {
    let best: PresencePayload | null = null;
    for (const meta of metas) {
      if (typeof meta.username !== "string" || typeof meta.rating !== "number") continue;
      const status: Activity = meta.status in ACTIVITY_RANK ? meta.status : "online";
      if (!best || ACTIVITY_RANK[status] > ACTIVITY_RANK[best.status]) {
        best = { username: meta.username, rating: meta.rating, status, game: meta.game ?? null };
      }
    }
    if (best) players[id] = { id, ...best };
  }
  return players;
}

// ---- Matchmaking ----------------------------------------------------------------------------

export type QueueState =
  | { phase: "idle" }
  /** The join request is in flight. */
  | { phase: "joining"; seconds: number }
  /** In the queue; `since` is when the search began (browser clock). */
  | { phase: "searching"; seconds: number; since: number }
  /** Paired; on the way to the board. */
  | { phase: "found"; seconds: number; gameId: string };

/** Replies from join_queue, queue_heartbeat and leave_queue. */
export type QueueReply = { status: "queued" | "matched" | "in_game" | "none"; game_id?: string };

export function isQueueReply(value: unknown): value is QueueReply {
  const v = value as Partial<QueueReply> | null;
  return !!v && typeof v.status === "string";
}

// ---- Challenges -----------------------------------------------------------------------------

export type ChallengeColor = "white" | "black" | "random";
export type ChallengeStatus = "pending" | "accepted" | "declined" | "cancelled";

/** Row shape of public.challenges. */
export type ChallengeRow = {
  id: string;
  challenger: string;
  challenged: string;
  time_control: number;
  /** The challenger's colour. */
  color: ChallengeColor;
  status: ChallengeStatus;
  game_id: string | null;
  rematch_of: string | null;
  created_at: string;
  expires_at: string;
};

/** A challenge with both players' profiles. */
export type Challenge = ChallengeRow & {
  challenger_profile: PlayerInfo;
  challenged_profile: PlayerInfo;
};

export const CHALLENGE_COLUMNS =
  "id, challenger, challenged, time_control, color, status, game_id, rematch_of, created_at, expires_at, " +
  "challenger_profile:profiles!challenges_challenger_fkey(id, username, rating), " +
  "challenged_profile:profiles!challenges_challenged_fkey(id, username, rating)";

/** How long a challenge stays open (mirrors the column default in supabase/schema.sql). */
export const CHALLENGE_SECONDS = 60;

/** The colour the challenged player will have. */
export function colorForChallenged(color: ChallengeColor): ChallengeColor {
  return color === "white" ? "black" : color === "black" ? "white" : "random";
}

// ---- Friends --------------------------------------------------------------------------------

/** Row shape of public.friendships, with both players' profiles. */
export type Friendship = {
  requester: string;
  addressee: string;
  status: "pending" | "accepted";
  created_at: string;
  responded_at: string | null;
  requester_profile: PlayerInfo;
  addressee_profile: PlayerInfo;
};

export const FRIENDSHIP_COLUMNS =
  "requester, addressee, status, created_at, responded_at, " +
  "requester_profile:profiles!friendships_requester_fkey(id, username, rating), " +
  "addressee_profile:profiles!friendships_addressee_fkey(id, username, rating)";

export type FriendLists = {
  /** Accepted friends, A to Z. */
  friends: PlayerInfo[];
  /** Requests waiting for my answer, newest first. */
  incoming: PlayerInfo[];
  /** Requests I have sent, newest first. */
  outgoing: PlayerInfo[];
};

export const NO_FRIENDS: FriendLists = { friends: [], incoming: [], outgoing: [] };

export function splitFriendships(rows: readonly Friendship[], me: string): FriendLists {
  const lists: FriendLists = { friends: [], incoming: [], outgoing: [] };
  const newest = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const row of newest) {
    const mine = row.requester === me;
    const other = mine ? row.addressee_profile : row.requester_profile;
    if (!other) continue;
    if (row.status === "accepted") lists.friends.push(other);
    else if (mine) lists.outgoing.push(other);
    else lists.incoming.push(other);
  }
  lists.friends.sort((a, b) => a.username.localeCompare(b.username, undefined, { sensitivity: "base" }));
  return lists;
}

/** Where I stand with another player. */
export type Relation = "self" | "friend" | "incoming" | "outgoing" | "none";

export function relationTo(lists: FriendLists, me: string | null, id: string): Relation {
  if (id === me) return "self";
  if (lists.friends.some((p) => p.id === id)) return "friend";
  if (lists.incoming.some((p) => p.id === id)) return "incoming";
  if (lists.outgoing.some((p) => p.id === id)) return "outgoing";
  return "none";
}

/**
 * A username prefix as an ILIKE pattern. Usernames are letters, digits and underscores, so
 * anything else is dropped and the underscore (a LIKE wildcard) is escaped.
 */
export function usernamePattern(query: string): string | null {
  const clean = query.replace(/[^A-Za-z0-9_]/g, "").slice(0, 20);
  if (!clean) return null;
  return `${clean.replace(/_/g, "\\_")}%`;
}
