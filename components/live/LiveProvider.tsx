"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { playSound, primeAudio } from "@/lib/audio";
import {
  CHALLENGE_COLUMNS,
  FRIENDSHIP_COLUMNS,
  NO_FRIENDS,
  PRESENCE_TOPIC,
  isQueueReply,
  mergePresence,
  splitFriendships,
  type Activity,
  type Challenge,
  type ChallengeColor,
  type ChallengeRow,
  type FriendLists,
  type Friendship,
  type OnlinePlayer,
  type PresencePayload,
  type QueueReply,
  type QueueState,
} from "@/lib/live";
import type { GameRow, PlayerInfo } from "@/lib/online";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { openAuthorizedChannel } from "@/lib/supabase/realtime";
import LiveToasts from "./LiveToasts";

/** A short message in the corner: a declined challenge, a new friend request. */
export type Notice = { id: number; text: string; href?: string; cta?: string };

type Result = { error: string | null };

type LiveContextValue = {
  me: PlayerInfo | null;
  /** Signed-in members with the site open, by user id. */
  online: Record<string, OnlinePlayer>;
  /** Server clock minus browser clock, in ms. */
  clockOffset: number;

  queue: QueueState;
  queueError: string | null;
  startSearch: (seconds: number) => void;
  cancelSearch: () => void;

  /** My game in progress, if any. */
  currentGameId: string | null;
  /** The game room reports whether a game I am seated in is still in progress. */
  syncGame: (gameId: string, active: boolean) => void;

  /** Open challenges to and from me (expired ones are filtered by the views). */
  challenges: Challenge[];
  sendChallenge: (target: PlayerInfo, seconds: number, color: ChallengeColor, rematchOf?: string) => Promise<Result>;
  respondChallenge: (id: string, accept: boolean) => Promise<Result>;
  cancelChallenge: (id: string) => Promise<void>;

  friends: FriendLists;
  friendsLoaded: boolean;
  addFriend: (target: PlayerInfo) => Promise<Result>;
  answerFriend: (requester: string, accept: boolean) => Promise<Result>;
  removeFriend: (other: string) => Promise<Result>;

  notices: Notice[];
  dismissNotice: (id: number) => void;
};

const LiveContext = createContext<LiveContextValue | null>(null);

export function useLive(): LiveContextValue {
  const value = useContext(LiveContext);
  if (!value) throw new Error("useLive must be used inside <LiveProvider>.");
  return value;
}

const HEARTBEAT_MS = 8_000;
const OUTGOING_POLL_MS = 4_000;
/** Safety-net refresh of open challenges: rare while Realtime is healthy, brisk when it is not. */
const INVITE_POLL_HEALTHY_MS = 20_000;
const INVITE_POLL_DEGRADED_MS = 4_000;
const FRIENDS_REFRESH_MS = 60_000;
const NOTICE_MS = 6_500;

/**
 * The live club, for the whole site: who is online, the quick-play queue, challenges and
 * friends. Everything trusted happens in Postgres (supabase/schema.sql, sections 6 to 8);
 * this keeps the browser in step through Realtime, with light polling as a safety net.
 */
export default function LiveProvider({ me, children }: { me: PlayerInfo | null; children: ReactNode }) {
  const router = useRouter();
  const meId = me?.id ?? null;

  const [online, setOnline] = useState<Record<string, OnlinePlayer>>({});
  const [clockOffset, setClockOffset] = useState(0);
  const [queue, setQueue] = useState<QueueState>({ phase: "idle" });
  const [queueError, setQueueError] = useState<string | null>(null);
  const [currentGameId, setCurrentGameId] = useState<string | null>(null);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [friendRows, setFriendRows] = useState<Friendship[] | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);

  const queueRef = useRef(queue);
  const challengesRef = useRef(challenges);
  useEffect(() => {
    queueRef.current = queue;
    challengesRef.current = challenges;
  }, [queue, challenges]);

  /** Games this tab has already opened, so two signals for one game navigate once. */
  const entered = useRef(new Set<string>());
  /** Challenges sent from this tab: when one is accepted, this tab goes to the board. */
  const sentHere = useRef(new Set<string>());
  /** Last status seen per challenge, so each change is announced once. */
  const lastStatus = useRef(new Map<string, ChallengeRow["status"]>());
  /** Whether the Realtime channel for my rows is joined; polling speeds up when it is not. */
  const liveHealthy = useRef(false);
  const lastInviteRefresh = useRef(0);
  /** Bumped whenever a search is abandoned, so late replies to it are ignored. */
  const searchGeneration = useRef(0);
  /** The session token, kept for the leave-the-queue request sent as the tab closes. */
  const accessToken = useRef<string | null>(null);
  const noticeSeq = useRef(0);

  // ---- Notices ----------------------------------------------------------------------------
  const dismissNotice = useCallback((id: number) => setNotices((list) => list.filter((n) => n.id !== id)), []);
  const notify = useCallback(
    (notice: Omit<Notice, "id">) => {
      const id = ++noticeSeq.current;
      setNotices((list) => [...list.slice(-2), { ...notice, id }]);
      setTimeout(() => dismissNotice(id), NOTICE_MS);
    },
    [dismissNotice],
  );

  // ---- Entering a game --------------------------------------------------------------------
  const enterGame = useCallback(
    (gameId: string, seconds?: number) => {
      setCurrentGameId(gameId);
      if (entered.current.has(gameId)) return;
      entered.current.add(gameId);
      searchGeneration.current++;
      setQueueError(null);
      setQueue(seconds ? { phase: "found", seconds, gameId } : { phase: "idle" });
      // The board takes over from here; "found" only bridges the navigation.
      setTimeout(() => setQueue((q) => (q.phase === "found" && q.gameId === gameId ? { phase: "idle" } : q)), 3000);
      playSound("start");
      router.push(`/play/${gameId}`);
    },
    [router],
  );

  const syncGame = useCallback((gameId: string, active: boolean) => {
    setCurrentGameId((id) => (active ? gameId : id === gameId ? null : id));
  }, []);

  // ---- Clock offset -----------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    const sentAt = Date.now();
    createClient()
      .rpc("server_time")
      .then(({ data }) => {
        if (cancelled || typeof data !== "string") return;
        setClockOffset(Date.parse(data) - (sentAt + Date.now()) / 2);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** React to a challenge row changing, from Realtime or from polling. */
  const onChallengeRow = useCallback(
    (row: ChallengeRow) => {
      if (!meId) return;
      const before = lastStatus.current.get(row.id);
      if (before === row.status) return;
      lastStatus.current.set(row.id, row.status);
      const known = challengesRef.current.find((c) => c.id === row.id);

      if (row.status === "pending" && row.challenged === meId && before === undefined) {
        playSound("notify");
      } else if (row.status === "accepted" && row.game_id) {
        if (row.challenger === meId && sentHere.current.has(row.id)) enterGame(row.game_id, row.time_control);
        else if (row.challenger === meId) {
          setCurrentGameId(row.game_id);
          notify({ text: "Challenge accepted.", href: `/play/${row.game_id}`, cta: "Open game" });
        }
      } else if (row.status === "declined" && row.challenger === meId) {
        const name = known?.challenged_profile.username ?? "Your opponent";
        notify({ text: known?.rematch_of ? `${name} declined the rematch.` : `${name} declined your challenge.` });
      }
    },
    [meId, enterGame, notify],
  );

  // ---- Loaders ----------------------------------------------------------------------------
  const refreshChallenges = useCallback(async () => {
    if (!meId) return;
    lastInviteRefresh.current = Date.now();
    const { data } = await createClient()
      .from("challenges")
      .select(CHALLENGE_COLUMNS)
      .eq("status", "pending")
      .gt("expires_at", new Date(Date.now() - 5_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(20);
    if (!data) return;
    const rows = data as unknown as Challenge[];
    // Polling and Realtime share one path, so an invite found either way rings once.
    for (const row of rows) onChallengeRow(row);
    setChallenges(rows);
  }, [meId, onChallengeRow]);

  const refreshFriends = useCallback(async (): Promise<Friendship[] | null> => {
    if (!meId) return null;
    const { data } = await createClient().from("friendships").select(FRIENDSHIP_COLUMNS);
    if (!data) return null;
    const rows = data as unknown as Friendship[];
    setFriendRows(rows);
    return rows;
  }, [meId]);

  // ---- Initial state when signed in ---------------------------------------------------------
  useEffect(() => {
    if (!meId) return;
    const supabase = createClient();
    let cancelled = false;

    // (Challenges and friends load when the Realtime channel below connects.)
    // A game already in progress (another tab, or a reload).
    supabase
      .from("games")
      .select("id")
      .eq("status", "active")
      .or(`white_id.eq.${meId},black_id.eq.${meId}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(async ({ data }) => {
        if (cancelled || !data) return;
        // Let the server settle a game whose clock has run out while nobody watched.
        const { data: settled } = await supabase.rpc("claim_timeout", { game_id: data.id });
        if (!cancelled && (settled as GameRow | null)?.status === "active") setCurrentGameId(data.id);
      });

    // A search that survived a reload.
    supabase
      .from("match_queue")
      .select("time_control, joined_at, game_id")
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        if (data.game_id) {
          void supabase.rpc("queue_heartbeat"); // consumes the match; the game shows as in progress
          return;
        }
        setQueue({ phase: "searching", seconds: data.time_control, since: Date.parse(data.joined_at) });
      });

    supabase.auth.getSession().then(({ data }) => {
      accessToken.current = data.session?.access_token ?? null;
    });

    return () => {
      cancelled = true;
    };
  }, [meId]);

  // ---- Realtime: my queue row, challenges and friendships ----------------------------------
  useEffect(() => {
    if (!meId) return;
    const supabase = createClient();
    return openAuthorizedChannel(supabase, () =>
      supabase
        .channel(`live:${meId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "match_queue", filter: `user_id=eq.${meId}` }, (payload) => {
          const row = payload.new as { game_id?: string | null; time_control?: number } | null;
          if (!row?.game_id) return;
          const q = queueRef.current;
          if (q.phase === "searching" || q.phase === "joining") {
            void supabase.rpc("queue_heartbeat"); // clears the row
            enterGame(row.game_id, row.time_control);
          } else {
            setCurrentGameId(row.game_id);
          }
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "challenges", filter: `challenged=eq.${meId}` }, (payload) => {
          if (payload.new && "id" in payload.new) onChallengeRow(payload.new as ChallengeRow);
          void refreshChallenges();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "challenges", filter: `challenger=eq.${meId}` }, (payload) => {
          if (payload.new && "id" in payload.new) onChallengeRow(payload.new as ChallengeRow);
          void refreshChallenges();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "friendships", filter: `addressee=eq.${meId}` }, async (payload) => {
          const row = payload.new as Partial<Friendship> | null;
          const rows = await refreshFriends();
          if (payload.eventType === "INSERT" && row?.status === "pending") {
            const from = rows?.find((r) => r.requester === row.requester)?.requester_profile.username;
            playSound("notify");
            notify({ text: `${from ?? "A player"} sent you a friend request.`, href: "/friends", cta: "View" });
          }
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "friendships", filter: `requester=eq.${meId}` }, async (payload) => {
          const row = payload.new as Partial<Friendship> | null;
          const rows = await refreshFriends();
          if (payload.eventType === "UPDATE" && row?.status === "accepted") {
            const who = rows?.find((r) => r.addressee === row.addressee)?.addressee_profile.username;
            notify({ text: `${who ?? "A player"} accepted your friend request.`, href: "/friends", cta: "View" });
          }
        })
        .subscribe((status, error) => {
          liveHealthy.current = status === "SUBSCRIBED";
          if (error) console.warn(`Realtime (live:${meId}) ${status}`, error);
          // Load (or catch up) once the subscription is live; load anyway if Realtime is unreachable.
          if (status === "SUBSCRIBED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            void refreshChallenges();
            void refreshFriends();
          }
        }),
    );
  }, [meId, enterGame, onChallengeRow, refreshChallenges, refreshFriends, notify]);

  // Open challenges: refresh when the tab comes back, and now and then as a safety net.
  useEffect(() => {
    if (!meId) return;
    const visible = () => document.visibilityState === "visible";
    const tick = () => {
      const every = liveHealthy.current ? INVITE_POLL_HEALTHY_MS : INVITE_POLL_DEGRADED_MS;
      if (visible() && Date.now() - lastInviteRefresh.current >= every) void refreshChallenges();
    };
    const onReturn = () => {
      if (visible()) void refreshChallenges();
    };
    const id = setInterval(tick, 2_000);
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [meId, refreshChallenges]);

  // My game in progress: clear it when the game ends, wherever I am on the site.
  useEffect(() => {
    if (!currentGameId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`live-game:${currentGameId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${currentGameId}` }, (payload) => {
        if ((payload.new as Partial<GameRow>).status !== "active") {
          setCurrentGameId((id) => (id === currentGameId ? null : id));
        }
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentGameId]);

  // Friends: refresh now and then (Realtime does not deliver another player's deletes).
  useEffect(() => {
    if (!meId) return;
    const refresh = () => {
      if (document.visibilityState === "visible") void refreshFriends();
    };
    const id = setInterval(refresh, FRIENDS_REFRESH_MS);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", refresh);
    };
  }, [meId, refreshFriends]);

  // Outgoing challenges: poll their status as a safety net for a missed Realtime event.
  const outgoingIds = useMemo(
    () => challenges.filter((c) => c.challenger === meId && c.status === "pending").map((c) => c.id),
    [challenges, meId],
  );
  const outgoingKey = outgoingIds.join(",");
  useEffect(() => {
    if (!outgoingKey) return;
    const ids = outgoingKey.split(",");
    const id = setInterval(async () => {
      const { data } = await createClient()
        .from("challenges")
        .select("id, challenger, challenged, time_control, color, status, game_id, rematch_of, created_at, expires_at")
        .in("id", ids);
      if (!data) return;
      for (const row of data as ChallengeRow[]) onChallengeRow(row);
      if (data.some((row) => row.status !== "pending" || Date.parse(row.expires_at) < Date.now())) void refreshChallenges();
    }, OUTGOING_POLL_MS);
    return () => clearInterval(id);
  }, [outgoingKey, onChallengeRow, refreshChallenges]);

  // ---- Presence ---------------------------------------------------------------------------
  const activity: Activity = currentGameId
    ? "playing"
    : queue.phase === "searching" || queue.phase === "joining"
      ? "searching"
      : "online";
  const myName = me?.username ?? null;
  const myRating = me?.rating ?? null;
  const payload = useMemo<PresencePayload | null>(
    () =>
      myName !== null && myRating !== null
        ? { username: myName, rating: myRating, status: activity, game: currentGameId }
        : null,
    [myName, myRating, activity, currentGameId],
  );
  const payloadRef = useRef(payload);
  const presence = useRef<{ channel: RealtimeChannel; ready: boolean } | null>(null);

  useEffect(() => {
    if (!meId) return;
    const supabase = createClient();
    let slot: { channel: RealtimeChannel; ready: boolean } | null = null;
    const close = openAuthorizedChannel(supabase, () => {
      const channel = supabase.channel(PRESENCE_TOPIC, { config: { private: true, presence: { key: meId } } });
      const opened = { channel, ready: false };
      slot = opened;
      presence.current = opened;
      return channel
        .on("presence", { event: "sync" }, () => setOnline(mergePresence(channel.presenceState<PresencePayload>())))
        .subscribe((status, error) => {
          if (error) console.warn(`Realtime (${PRESENCE_TOPIC}) ${status}`, error);
          if (status !== "SUBSCRIBED") return;
          opened.ready = true;
          if (payloadRef.current) void channel.track(payloadRef.current);
        });
    });
    return () => {
      if (slot && presence.current === slot) presence.current = null;
      close();
    };
  }, [meId]);

  useEffect(() => {
    payloadRef.current = payload;
    const slot = presence.current;
    if (payload && slot?.ready) void slot.channel.track(payload);
  }, [payload]);

  // ---- Quick play -------------------------------------------------------------------------
  const handleQueueReply = useCallback(
    (reply: QueueReply, seconds: number, generation: number) => {
      if ((reply.status === "matched" || reply.status === "in_game") && reply.game_id) {
        enterGame(reply.game_id, seconds);
      } else if (reply.status === "queued") {
        if (generation !== searchGeneration.current) {
          void createClient().rpc("leave_queue"); // cancelled while the request was in flight
          return;
        }
        setQueue((q) => (q.phase === "searching" && q.seconds === seconds ? q : { phase: "searching", seconds, since: Date.now() }));
      }
    },
    [enterGame],
  );

  const startSearch = useCallback(
    (seconds: number) => {
      if (!meId) {
        router.push("/login?next=/play");
        return;
      }
      const q = queueRef.current;
      if ((q.phase === "searching" || q.phase === "joining") && q.seconds === seconds) return;
      if (q.phase === "found") return;
      primeAudio(); // a click is the only moment browsers allow audio to start
      const generation = ++searchGeneration.current;
      setQueueError(null);
      setQueue({ phase: "joining", seconds });
      const supabase = createClient();
      void (async () => {
        const { data: session } = await supabase.auth.getSession();
        accessToken.current = session.session?.access_token ?? accessToken.current;
        const { data, error } = await supabase.rpc("join_queue", { seconds });
        if (error) {
          if (generation === searchGeneration.current) {
            setQueue({ phase: "idle" });
            setQueueError(error.message);
          }
          return;
        }
        if (isQueueReply(data)) handleQueueReply(data, seconds, generation);
      })();
    },
    [meId, router, handleQueueReply],
  );

  const cancelSearch = useCallback(() => {
    searchGeneration.current++;
    setQueue({ phase: "idle" });
    void createClient()
      .rpc("leave_queue")
      .then(({ data }) => {
        // Paired just before leaving: the game has started, so take the seat.
        if (isQueueReply(data) && data.status === "matched" && data.game_id) enterGame(data.game_id);
      });
  }, [enterGame]);

  // Heartbeat while searching: keeps the entry alive and catches a missed Realtime match.
  const searchingSeconds = queue.phase === "searching" ? queue.seconds : null;
  useEffect(() => {
    if (searchingSeconds === null) return;
    const supabase = createClient();
    const generation = searchGeneration.current;
    const beat = async () => {
      const { data } = await supabase.rpc("queue_heartbeat");
      if (!isQueueReply(data) || generation !== searchGeneration.current) return;
      if (data.status === "matched" && data.game_id) {
        enterGame(data.game_id, searchingSeconds);
      } else if (data.status === "none") {
        // Dropped from the queue (the tab slept past the timeout): rejoin quietly.
        const again = await supabase.rpc("join_queue", { seconds: searchingSeconds });
        if (isQueueReply(again.data)) handleQueueReply(again.data, searchingSeconds, generation);
      }
    };
    const id = setInterval(beat, HEARTBEAT_MS);
    return () => clearInterval(id);
  }, [searchingSeconds, enterGame, handleQueueReply]);

  // Leave the queue when the tab closes, so nobody is paired with an empty chair.
  useEffect(() => {
    const onHide = () => {
      const q = queueRef.current;
      const token = accessToken.current;
      if ((q.phase !== "searching" && q.phase !== "joining") || !token) return;
      const { url, anonKey } = getSupabaseEnv();
      void fetch(`${url}/rest/v1/rpc/leave_queue`, {
        method: "POST",
        keepalive: true,
        headers: { apikey: anonKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: "{}",
      }).catch(() => {});
    };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  // ---- Challenges -------------------------------------------------------------------------
  const sendChallenge = useCallback(
    async (target: PlayerInfo, seconds: number, color: ChallengeColor, rematchOf?: string): Promise<Result> => {
      const { data: sent, error } = await createClient().rpc("send_challenge", {
        target: target.id,
        seconds,
        color,
        rematch_of: rematchOf ?? null,
      });
      const data = sent as ChallengeRow | null;
      if (error || !data) return { error: error?.message ?? "The challenge could not be sent." };
      sentHere.current.add(data.id);
      lastStatus.current.set(data.id, data.status);
      if (data.status === "accepted" && data.game_id) {
        // They had already asked for the same game: it starts now.
        enterGame(data.game_id, data.time_control);
      } else if (queueRef.current.phase === "searching" || queueRef.current.phase === "joining") {
        cancelSearch();
      }
      await refreshChallenges();
      return { error: null };
    },
    [enterGame, cancelSearch, refreshChallenges],
  );

  const respondChallenge = useCallback(
    async (id: string, accept: boolean): Promise<Result> => {
      const { data: answered, error } = await createClient().rpc("respond_challenge", { challenge_id: id, accept });
      const data = answered as ChallengeRow | null;
      if (error || !data) {
        await refreshChallenges();
        return { error: error?.message ?? "That challenge is no longer open." };
      }
      lastStatus.current.set(data.id, data.status);
      if (data.status === "accepted" && data.game_id) {
        if (queueRef.current.phase === "searching" || queueRef.current.phase === "joining") {
          searchGeneration.current++;
          void createClient().rpc("leave_queue");
        }
        enterGame(data.game_id, data.time_control);
      }
      setChallenges((list) => list.filter((c) => c.id !== id));
      return { error: null };
    },
    [enterGame, refreshChallenges],
  );

  const cancelChallenge = useCallback(
    async (id: string) => {
      setChallenges((list) => list.filter((c) => c.id !== id));
      await createClient().rpc("cancel_challenge", { challenge_id: id });
      await refreshChallenges();
    },
    [refreshChallenges],
  );

  // ---- Friends ----------------------------------------------------------------------------
  const friendRpc = useCallback(
    async (fn: string, args: Record<string, unknown>): Promise<Result> => {
      const { error } = await createClient().rpc(fn, args);
      await refreshFriends();
      return { error: error?.message ?? null };
    },
    [refreshFriends],
  );
  const addFriend = useCallback(
    async (target: PlayerInfo): Promise<Result> => {
      const { data, error } = await createClient().rpc("send_friend_request", { target: target.id });
      await refreshFriends();
      // They had already asked: the request was accepted on the spot.
      if (!error && data === "accepted") notify({ text: `You and ${target.username} are now friends.` });
      return { error: error?.message ?? null };
    },
    [refreshFriends, notify],
  );
  const answerFriend = useCallback(
    (requester: string, accept: boolean) => friendRpc("respond_friend_request", { requester_id: requester, accept }),
    [friendRpc],
  );
  const removeFriend = useCallback((other: string) => friendRpc("remove_friend", { other }), [friendRpc]);

  const friends = useMemo(() => (friendRows && meId ? splitFriendships(friendRows, meId) : NO_FRIENDS), [friendRows, meId]);

  const value = useMemo<LiveContextValue>(
    () => ({
      me,
      online,
      clockOffset,
      queue,
      queueError,
      startSearch,
      cancelSearch,
      currentGameId,
      syncGame,
      challenges,
      sendChallenge,
      respondChallenge,
      cancelChallenge,
      friends,
      friendsLoaded: friendRows !== null,
      addFriend,
      answerFriend,
      removeFriend,
      notices,
      dismissNotice,
    }),
    [
      me,
      online,
      clockOffset,
      queue,
      queueError,
      startSearch,
      cancelSearch,
      currentGameId,
      syncGame,
      challenges,
      sendChallenge,
      respondChallenge,
      cancelChallenge,
      friends,
      friendRows,
      addFriend,
      answerFriend,
      removeFriend,
      notices,
      dismissNotice,
    ],
  );

  return (
    <LiveContext.Provider value={value}>
      {children}
      {me && <LiveToasts />}
    </LiveContext.Provider>
  );
}
