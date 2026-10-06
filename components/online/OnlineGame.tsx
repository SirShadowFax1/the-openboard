"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Chess } from "chess.js";
import { Check, Copy, Eye, Flag, Handshake, Link2, LogIn, Swords, X } from "lucide-react";
import ChessBoardView from "@/components/chess/ChessBoardView";
import ChroniclePanel, { PanelButton } from "@/components/chess/ChroniclePanel";
import { capturedPieces, materialBalance, type MoveInput } from "@/lib/chess";
import {
  buildGameFromUci,
  GAME_COLUMNS,
  moveToUci,
  otherSide,
  seatOf,
  uciToMove,
  type GameRow,
  type PlayerInfo,
  type Side,
} from "@/lib/online";
import { playMoveSounds, playSound, setMuted } from "@/lib/sound";
import { createClient } from "@/lib/supabase/client";
import OnlineResultModal from "./OnlineResultModal";
import PlayerBar from "./PlayerBar";

/** Leaves room above and below the board for the two player bars. */
const ONLINE_BOARD_CLASS =
  "w-[min(100%,calc(100dvh-17rem))] min-w-[280px] lg:w-[min(calc(100vw-30rem),calc(100dvh-15rem))]";

/**
 * A move shown before the database has confirmed it: our own move while the RPC
 * is in flight, or the opponent's move received by broadcast.
 */
type PendingMove = {
  ply: number;
  uci: string;
  whiteMs: number;
  blackMs: number;
  /** Server-clock time at which the next turn began. */
  turnStartedAt: string;
};

type State = { row: GameRow; pending: PendingMove[] };
type Action =
  | { type: "adopt"; row: GameRow }
  | { type: "pending"; move: PendingMove }
  | { type: "clear-pending" };

/** Keep only pending moves that continue the confirmed game, in order, legally. */
function continuePending(row: GameRow, pending: PendingMove[]): PendingMove[] {
  if (row.status !== "active") return [];
  const sorted = [...pending].sort((a, b) => a.ply - b.ply);
  const game = buildGameFromUci(row.moves_uci);
  const kept: PendingMove[] = [];
  let expected = row.moves_uci.length;
  for (const move of sorted) {
    if (move.ply < expected) continue; // already confirmed
    if (move.ply !== expected) break;
    try {
      game.move(uciToMove(move.uci));
    } catch {
      break;
    }
    kept.push(move);
    expected++;
  }
  return kept;
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "adopt":
      // The database row is the source of truth; `version` orders updates.
      if (action.row.version <= state.row.version) return state;
      return { row: action.row, pending: continuePending(action.row, state.pending) };
    case "pending": {
      if (state.pending.some((p) => p.ply === action.move.ply)) return state;
      const next = continuePending(state.row, [...state.pending, action.move]);
      return next.length > state.pending.length ? { ...state, pending: next } : state;
    }
    case "clear-pending":
      return state.pending.length ? { ...state, pending: [] } : state;
  }
}

function isPendingMove(value: unknown): value is PendingMove {
  const v = value as Partial<PendingMove> | null;
  return (
    !!v &&
    typeof v.ply === "number" &&
    typeof v.uci === "string" &&
    /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(v.uci) &&
    typeof v.whiteMs === "number" &&
    typeof v.blackMs === "number" &&
    typeof v.turnStartedAt === "string"
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type OnlineGameProps = {
  initialGame: GameRow;
  initialPlayers: PlayerInfo[];
  userId: string | null;
  shareUrl: string;
};

export default function OnlineGame({ initialGame, initialPlayers, userId, shareUrl }: OnlineGameProps) {
  const gameId = initialGame.id;
  const router = useRouter();
  const [{ row, pending }, dispatch] = useReducer(reducer, { row: initialGame, pending: [] });
  const [players, setPlayers] = useState<Record<string, PlayerInfo>>(() =>
    Object.fromEntries(initialPlayers.map((p) => [p.id, p])),
  );
  const [now, setNow] = useState<number | null>(null);
  const [offset, setOffset] = useState(0); // server clock minus browser clock, in ms
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [resultDismissed, setResultDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [muted, setMutedState] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const mySide = seatOf(row, userId);
  const orientation: Side = mySide ?? "white";

  // ---- Derived position and clocks ---------------------------------------------------------
  const displayMoves = useMemo(() => [...row.moves_uci, ...pending.map((p) => p.uci)], [row.moves_uci, pending]);
  const game = useMemo(() => {
    try {
      return buildGameFromUci(displayMoves);
    } catch {
      // Should never happen (the server referees every move), but never crash the page over it.
      return new Chess(row.fen);
    }
  }, [displayMoves, row.fen]);
  const sideToMove: Side = game.turn() === "w" ? "white" : "black";
  const lastPending = pending.at(-1);
  const clockBase = lastPending
    ? { white: lastPending.whiteMs, black: lastPending.blackMs, startedAt: lastPending.turnStartedAt }
    : { white: row.white_ms, black: row.black_ms, startedAt: row.turn_started_at };
  const clockRunning = row.status === "active" && clockBase.startedAt !== null && now !== null;
  const elapsed = clockRunning ? Math.max(0, now + offset - Date.parse(clockBase.startedAt!)) : 0;
  const whiteMs = clockBase.white - (clockRunning && sideToMove === "white" ? elapsed : 0);
  const blackMs = clockBase.black - (clockRunning && sideToMove === "black" ? elapsed : 0);
  const sideToMoveMs = sideToMove === "white" ? whiteMs : blackMs;

  // ---- Server sync helpers ------------------------------------------------------------------
  const resync = useCallback(async () => {
    const { data } = await createClient().from("games").select(GAME_COLUMNS).eq("id", gameId).single();
    if (data) dispatch({ type: "adopt", row: data as unknown as GameRow });
  }, [gameId]);

  const callRpc = useCallback(
    async (fn: string, args: Record<string, unknown> = {}) => {
      setBusy(true);
      const { data, error } = await createClient().rpc(fn, { game_id: gameId, ...args });
      setBusy(false);
      if (error) {
        setNotice(error.message);
        await resync();
        return null;
      }
      dispatch({ type: "adopt", row: data as GameRow });
      return data as GameRow;
    },
    [gameId, resync],
  );

  // ---- Effects ------------------------------------------------------------------------------
  // Tick the clocks.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, []);

  // Measure the offset between this browser's clock and the database clock.
  useEffect(() => {
    let cancelled = false;
    const sentAt = Date.now();
    createClient()
      .rpc("server_time")
      .then(({ data }) => {
        if (cancelled || typeof data !== "string") return;
        const receivedAt = Date.now();
        setOffset(Date.parse(data) - (sentAt + receivedAt) / 2);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Realtime: database changes (authoritative) and broadcast moves (instant).
  useEffect(() => {
    const supabase = createClient();

    const dbChannel = supabase
      .channel(`game-db:${gameId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${gameId}` }, (payload) =>
        dispatch({ type: "adopt", row: payload.new as GameRow }),
      )
      .subscribe((status) => {
        // Catch anything that changed between the page render and the subscription.
        if (status === "SUBSCRIBED") void resync();
      });

    const moveChannel = supabase
      .channel(`game:${gameId}`, { config: { private: true, broadcast: { self: false } } })
      .on("broadcast", { event: "move" }, ({ payload }) => {
        if (isPendingMove(payload)) dispatch({ type: "pending", move: payload });
      })
      .on("broadcast", { event: "resync" }, () => {
        dispatch({ type: "clear-pending" });
        void resync();
      })
      .subscribe();
    channelRef.current = moveChannel;

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(dbChannel);
      void supabase.removeChannel(moveChannel);
    };
  }, [gameId, resync]);

  // Fetch profiles for newly seated players.
  useEffect(() => {
    const missing = [row.white_id, row.black_id].filter((id): id is string => !!id && !players[id]);
    if (missing.length === 0) return;
    createClient()
      .from("profiles")
      .select("id, username, rating")
      .in("id", missing)
      .then(({ data }) => {
        if (data) setPlayers((prev) => ({ ...prev, ...Object.fromEntries(data.map((p) => [p.id, p as PlayerInfo])) }));
      });
  }, [row.white_id, row.black_id, players]);

  // Move sounds whenever a new move appears on the board (ours, broadcast, or from the database).
  const soundedPly = useRef(displayMoves.length);
  useEffect(() => {
    if (displayMoves.length > soundedPly.current) {
      const last = game.history({ verbose: true }).at(-1);
      if (last) playMoveSounds(last.isCapture(), game.inCheck(), game.isGameOver());
    }
    soundedPly.current = displayMoves.length;
  }, [displayMoves.length, game]);

  // Bell for endings that aren't a move (resignation, timeout, agreement), and refresh the nav Elo.
  const lastStatus = useRef(row.status);
  useEffect(() => {
    if (lastStatus.current === "active" && row.status === "finished") {
      if (row.termination === "resignation" || row.termination === "timeout" || row.termination === "agreement") {
        playSound("gameover");
      }
      router.refresh();
    }
    lastStatus.current = row.status;
  }, [row.status, row.termination, router]);

  // When the side to move runs out of time, ask the server to rule on it.
  const lastClaim = useRef(0);
  useEffect(() => {
    if (!clockRunning || sideToMoveMs > 0) return;
    const at = Date.now();
    if (at - lastClaim.current < 1500) return;
    lastClaim.current = at;
    createClient()
      .rpc("claim_timeout", { game_id: gameId })
      .then(({ data }) => {
        if (data) dispatch({ type: "adopt", row: data as GameRow });
      });
  }, [clockRunning, sideToMoveMs, gameId]);

  // Resign needs a second click within a few seconds.
  useEffect(() => {
    if (!confirmResign) return;
    const id = setTimeout(() => setConfirmResign(false), 4000);
    return () => clearTimeout(id);
  }, [confirmResign]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);

  // ---- Actions ------------------------------------------------------------------------------
  async function submit(move: PendingMove) {
    const supabase = createClient();
    for (let attempt = 0; attempt < 16; attempt++) {
      const { data, error } = await supabase.rpc("submit_move", { game_id: gameId, ply: move.ply, uci: move.uci });
      if (!error) {
        dispatch({ type: "adopt", row: data as GameRow });
        return;
      }
      // The opponent's previous move may not be saved yet; give it a moment.
      if (error.message.includes("board has changed") && attempt < 15) {
        await sleep(250);
        continue;
      }
      setNotice(error.message);
      dispatch({ type: "clear-pending" });
      void channelRef.current?.send({ type: "broadcast", event: "resync", payload: {} });
      await resync();
      return;
    }
  }

  function handleMove(input: MoveInput) {
    if (!mySide || row.status !== "active" || mySide !== sideToMove) return;
    const serverNow = Date.now() + offset;
    const spent = clockBase.startedAt ? Math.max(0, serverNow - Date.parse(clockBase.startedAt)) : 0;
    const move: PendingMove = {
      ply: displayMoves.length,
      uci: moveToUci(input),
      whiteMs: mySide === "white" ? Math.max(0, clockBase.white - spent) : clockBase.white,
      blackMs: mySide === "black" ? Math.max(0, clockBase.black - spent) : clockBase.black,
      turnStartedAt: new Date(serverNow).toISOString(),
    };
    setNotice(null);
    dispatch({ type: "pending", move });
    void channelRef.current?.send({ type: "broadcast", event: "move", payload: move });
    void submit(move);
  }

  function toggleMute() {
    setMuted(!muted);
    setMutedState(!muted);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      // Clipboard unavailable; the link is visible to copy by hand.
    }
  }

  // ---- Render -------------------------------------------------------------------------------
  const whitePlayer = row.white_id ? (players[row.white_id] ?? null) : null;
  const blackPlayer = row.black_id ? (players[row.black_id] ?? null) : null;
  const finished = row.status === "finished";
  const ratingFor = (side: Side, player: PlayerInfo | null) =>
    finished
      ? (side === "white" ? row.white_rating_after : row.black_rating_after)
      : (player?.rating ?? null);

  const bars: Record<Side, React.ReactNode> = {
    white: (
      <PlayerBar
        side="white"
        player={whitePlayer}
        rating={ratingFor("white", whitePlayer)}
        clockMs={whiteMs}
        running={clockRunning && sideToMove === "white"}
        isYou={mySide === "white"}
      />
    ),
    black: (
      <PlayerBar
        side="black"
        player={blackPlayer}
        rating={ratingFor("black", blackPlayer)}
        clockMs={blackMs}
        running={clockRunning && sideToMove === "black"}
        isYou={mySide === "black"}
      />
    ),
  };

  const canAbort = row.status === "waiting" || (row.status === "active" && row.moves_uci.length < 2);
  const opponentOffer = mySide && row.draw_offer === otherSide(mySide);
  const ownOffer = mySide && row.draw_offer === mySide;
  const isCreator = userId !== null && row.created_by === userId;

  let noticeBlock: React.ReactNode = null;
  if (row.status === "waiting") {
    noticeBlock = (
      <div className="rounded-md border border-gold/60 bg-gold/15 px-3 py-3">
        <p className="font-display text-sm font-bold text-ink">
          {isCreator ? "Your challenge is posted" : "An open challenge awaits"}
        </p>
        <p className="text-ink-soft">
          {isCreator
            ? "Send this link to your rival. The battle begins when they claim the empty seat."
            : "Claim the empty seat to accept the duel."}
        </p>
        {isCreator && (
          <div className="mt-2 flex items-center gap-2 rounded border border-walnut/30 bg-[#fbf4e2] px-2 py-1.5">
            <Link2 className="h-4 w-4 shrink-0 text-walnut" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink" title={shareUrl}>
              {shareUrl}
            </span>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-walnut hover:bg-walnut/10"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>
    );
  } else if (opponentOffer && row.status === "active") {
    noticeBlock = (
      <div className="rounded-md border border-gold/60 bg-gold/15 px-3 py-2.5" role="status">
        <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
          <Handshake className="h-4 w-4" aria-hidden="true" /> Your rival proposes a truce
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <PanelButton primary disabled={busy} onClick={() => callRpc("respond_draw", { accept: true })}>
            Accept
          </PanelButton>
          <PanelButton disabled={busy} onClick={() => callRpc("respond_draw", { accept: false })}>
            Decline
          </PanelButton>
        </div>
      </div>
    );
  } else if (ownOffer && row.status === "active") {
    noticeBlock = (
      <p className="rounded-md border border-walnut/30 bg-walnut/10 px-3 py-2 text-ink-soft italic" role="status">
        Your offer of a truce awaits an answer.
      </p>
    );
  } else if (!mySide && row.status === "active") {
    noticeBlock = (
      <p className="flex items-center gap-2 rounded-md border border-walnut/30 bg-walnut/10 px-3 py-2 text-ink-soft">
        <Eye className="h-4 w-4" aria-hidden="true" /> You are watching from the gallery.
        {row.draw_offer && ` ${row.draw_offer === "white" ? "White" : "Black"} has proposed a truce.`}
      </p>
    );
  }

  let actions: React.ReactNode = null;
  if (row.status === "waiting") {
    if (isCreator) {
      actions = (
        <PanelButton className="col-span-2" disabled={busy} onClick={() => callRpc("abort_game")}>
          <X className="h-4 w-4" aria-hidden="true" /> Withdraw Challenge
        </PanelButton>
      );
    } else if (userId) {
      const empty = row.white_id ? "Black" : "White";
      actions = (
        <PanelButton primary className="col-span-2" disabled={busy} onClick={() => callRpc("join_game")}>
          <Swords className="h-4 w-4" aria-hidden="true" /> Claim the {empty} Seat
        </PanelButton>
      );
    } else {
      actions = (
        <Link
          href={`/login?next=${encodeURIComponent(`/play/${gameId}`)}`}
          className="col-span-2 inline-flex items-center justify-center gap-2 rounded-md border border-gold bg-walnut px-3 py-2 font-display text-sm font-semibold text-parchment-light shadow transition hover:bg-walnut-dark"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" /> Sign In to Accept
        </Link>
      );
    }
  } else if (row.status === "active" && mySide) {
    actions = (
      <>
        <PanelButton disabled={busy || !!ownOffer} onClick={() => callRpc("offer_draw")}>
          <Handshake className="h-4 w-4" aria-hidden="true" /> {ownOffer ? "Truce Offered" : "Offer Truce"}
        </PanelButton>
        {canAbort ? (
          <PanelButton disabled={busy} onClick={() => callRpc("abort_game")}>
            <X className="h-4 w-4" aria-hidden="true" /> Call It Off
          </PanelButton>
        ) : (
          <PanelButton
            primary={confirmResign}
            disabled={busy}
            onClick={() => {
              if (confirmResign) {
                setConfirmResign(false);
                void callRpc("resign_game");
              } else {
                setConfirmResign(true);
              }
            }}
          >
            <Flag className="h-4 w-4" aria-hidden="true" /> {confirmResign ? "Truly Yield?" : "Resign"}
          </PanelButton>
        )}
      </>
    );
  } else if (row.status === "finished" || row.status === "aborted") {
    actions = (
      <Link
        href="/play"
        className="col-span-2 inline-flex items-center justify-center gap-2 rounded-md border border-gold bg-walnut px-3 py-2 font-display text-sm font-semibold text-parchment-light shadow transition hover:bg-walnut-dark"
      >
        <Swords className="h-4 w-4" aria-hidden="true" /> Seek Another Duel
      </Link>
    );
  }

  const showResult = (row.status === "finished" || row.status === "aborted") && !resultDismissed;
  const topSide = otherSide(orientation);

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col items-center gap-6 px-4 pb-6 lg:flex-row lg:items-stretch lg:justify-center lg:gap-8 lg:px-8">
        <div className={`flex flex-col justify-center ${ONLINE_BOARD_CLASS}`}>
          {bars[topSide]}
          <div className={row.status === "waiting" ? "opacity-60 saturate-50" : ""}>
            <ChessBoardView
              id={`online-${gameId}`}
              game={game}
              orientation={orientation}
              movableColor={row.status === "active" && mySide ? (mySide === "white" ? "w" : "b") : null}
              onMove={handleMove}
              className="w-full"
            />
          </div>
          {bars[orientation]}
        </div>
        <div className="w-full max-w-md lg:w-[22rem] lg:max-w-none">
          <ChroniclePanel
            turn={game.turn()}
            inCheck={game.inCheck()}
            isOver={row.status === "finished" || row.status === "aborted"}
            overHint={row.status === "aborted" ? "Called off; no ratings changed" : "The result is entered in the ledger"}
            sanHistory={game.history()}
            captured={capturedPieces(game)}
            balance={materialBalance(game)}
            pgn={row.pgn ?? game.pgn()}
            muted={muted}
            onToggleMute={toggleMute}
            notice={
              <>
                {noticeBlock}
                {notice && (
                  <p
                    role="alert"
                    className="flex items-start justify-between gap-2 rounded-md border border-blood/40 bg-blood/10 px-3 py-2 text-blood"
                  >
                    {notice}
                    <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
                      <X className="h-4 w-4" />
                    </button>
                  </p>
                )}
              </>
            }
            actions={actions}
          />
        </div>
      </div>

      {showResult && (
        <OnlineResultModal
          row={row}
          players={{ white: whitePlayer, black: blackPlayer }}
          mySide={mySide}
          onClose={() => setResultDismissed(true)}
        />
      )}
    </>
  );
}
