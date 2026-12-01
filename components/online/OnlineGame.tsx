"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Chess } from "chess.js";
import { ArrowDownUp, Box, Flag, Handshake, Palette, Square as Flat, Volume2, VolumeX, X } from "lucide-react";
import ChessBoardView from "@/components/chess/ChessBoardView";
import Board3D from "@/components/chess/board3d/Board3DLazy";
import GameShell, { IconButton, RailActions, RailHeader, RailNotice } from "@/components/chess/GameShell";
import PlayerStrip from "@/components/chess/PlayerStrip";
import Scoresheet from "@/components/chess/Scoresheet";
import { useLive } from "@/components/live/LiveProvider";
import { playMoveSounds, playSound, setMuted } from "@/lib/audio";
import { useBoardTheme } from "@/lib/board-theme";
import { useBoardView } from "@/lib/board-view";
import { capturedPieces, materialBalance, scoreLine, type MoveInput } from "@/lib/chess";
import {
  buildGameFromUci,
  describeResult,
  FIRST_MOVE_SECONDS,
  GAME_COLUMNS,
  moveToUci,
  otherSide,
  seatOf,
  timeControlLabel,
  uciToMove,
  winnerColor,
  type GameRow,
  type PlayerInfo,
  type Side,
} from "@/lib/online";
import { createClient } from "@/lib/supabase/client";
import { openAuthorizedChannel } from "@/lib/supabase/realtime";
import { getCourtTitle } from "@/lib/titles";
import { button, cx } from "@/lib/ui";
import { useGameShortcuts, useHistoryView } from "@/lib/use-game-view";
import OnlineResultModal from "./OnlineResultModal";
import PostGameActions from "./PostGameActions";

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
};

export default function OnlineGame({ initialGame, initialPlayers, userId }: OnlineGameProps) {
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
  const [muted, setMutedState] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const mySide = seatOf(row, userId);
  const { syncGame } = useLive();
  const orientation: Side = flipped ? otherSide(mySide ?? "white") : (mySide ?? "white");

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
  const history = useHistoryView(game);
  const { theme, next: nextTheme } = useBoardTheme();
  const { view: boardView, toggle: toggleBoardView } = useBoardView();
  const is3d = boardView === "3d";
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

  // Each side has a short window for their first move; miss it and the game is called off.
  const awaitingFirstMove = row.status === "active" && displayMoves.length < 2;
  const firstMoveFrom = clockBase.startedAt ?? row.started_at ?? row.created_at;
  const firstMoveLeftMs =
    awaitingFirstMove && now !== null ? Date.parse(firstMoveFrom) + FIRST_MOVE_SECONDS * 1000 - (now + offset) : null;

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

    // The move channel is private, so it must join with the player's token, not the anon key.
    const closeMoves = openAuthorizedChannel(supabase, () => {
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
      return moveChannel;
    });

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(dbChannel);
      closeMoves();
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

  // When the side to move runs out of time (or misses the first-move window), ask the server to rule.
  const lastClaim = useRef(0);
  useEffect(() => {
    const flagged = clockRunning && sideToMoveMs <= 0;
    const unstarted = firstMoveLeftMs !== null && firstMoveLeftMs <= 0;
    if (!flagged && !unstarted) return;
    const at = Date.now();
    if (at - lastClaim.current < 1500) return;
    lastClaim.current = at;
    createClient()
      .rpc("claim_timeout", { game_id: gameId })
      .then(({ data }) => {
        if (data) dispatch({ type: "adopt", row: data as GameRow });
      });
  }, [clockRunning, sideToMoveMs, firstMoveLeftMs, gameId]);

  // Keep the site-wide "your game is on" state (nav pill, presence) in step with this board.
  useEffect(() => {
    if (mySide) syncGame(gameId, row.status === "active");
  }, [mySide, gameId, row.status, syncGame]);

  // Resign needs a second click within a few seconds.
  useEffect(() => {
    if (!confirmResign) return;
    const id = setTimeout(() => setConfirmResign(false), 4000);
    return () => clearTimeout(id);
  }, [confirmResign]);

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
    if (!mySide || row.status !== "active" || mySide !== sideToMove || !history.isLive) return;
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

  useGameShortcuts({
    f: () => setFlipped((f) => !f),
    m: toggleMute,
    t: nextTheme,
    ArrowLeft: history.back,
    ArrowRight: history.forward,
    Home: history.start,
    End: history.live,
  });
  // "3" toggles the 3D board (useGameShortcuts only knows its fixed key set).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "3" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      event.preventDefault();
      toggleBoardView();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleBoardView]);

  // ---- Render -------------------------------------------------------------------------------
  const seats: Record<Side, PlayerInfo | null> = {
    white: row.white_id ? (players[row.white_id] ?? null) : null,
    black: row.black_id ? (players[row.black_id] ?? null) : null,
  };
  const finished = row.status === "finished";
  const over = finished || row.status === "aborted";
  const lost = capturedPieces(game);
  const balance = materialBalance(game);
  const ratingFor = (side: Side) =>
    finished ? (side === "white" ? row.white_rating_after : row.black_rating_after) : (seats[side]?.rating ?? null);

  const strip = (side: Side) => {
    const rating = ratingFor(side);
    return (
      <PlayerStrip
        color={side === "white" ? "w" : "b"}
        name={seats[side]?.username ?? null}
        title={rating !== null ? getCourtTitle(rating).name : null}
        rating={rating}
        taken={side === "white" ? lost.b : lost.w}
        lead={side === "white" ? balance : -balance}
        toMove={row.status === "active" && sideToMove === side}
        isYou={mySide === side}
        clock={{
          ms: side === "white" ? whiteMs : blackMs,
          totalMs: row.time_control * 1000,
          running: clockRunning && sideToMove === side,
        }}
      />
    );
  };

  const opponent = mySide ? seats[otherSide(mySide)] : null;
  let status: string;
  if (row.status === "waiting") status = "Not started";
  else if (row.status === "aborted") status = "Aborted · unrated";
  else if (finished) {
    const { label } = describeResult(row);
    const winner = winnerColor(row);
    status = winner ? `${label} · ${winner === "w" ? "White" : "Black"} wins` : label;
  } else if (mySide && mySide === sideToMove) status = game.inCheck() ? "Your move · check" : "Your move";
  else if (mySide) status = `${opponent?.username ?? "Your opponent"} is thinking`;
  else status = `${sideToMove === "white" ? "White" : "Black"} to move${game.inCheck() ? " · check" : ""}`;

  const canAbort = row.status === "active" && row.moves_uci.length < 2;
  const opponentOffer = mySide !== null && row.draw_offer === otherSide(mySide);
  const ownOffer = mySide !== null && row.draw_offer === mySide;

  let noticeBlock: React.ReactNode = null;
  if (awaitingFirstMove && firstMoveLeftMs !== null) {
    const seconds = Math.max(0, Math.ceil(firstMoveLeftMs / 1000));
    const mine = mySide === sideToMove;
    noticeBlock = (
      <RailNotice>
        <span className="flex items-center justify-between gap-3">
          <span className={cx("font-medium", mine ? "text-fg" : "text-fg-2")}>
            {mine
              ? "Your first move"
              : mySide
                ? `Waiting for ${opponent?.username ?? "your opponent"} to move`
                : "Waiting for the first move"}
          </span>
          <span className={cx("font-mono text-sm tabular-nums", mine && seconds <= 10 ? "text-danger" : "text-fg-2")}>
            0:{String(seconds).padStart(2, "0")}
          </span>
        </span>
        <span className="mt-2.5 block h-[3px] overflow-hidden rounded-full bg-line" aria-hidden="true">
          <span
            className={cx("block h-full origin-left transition-transform duration-100 ease-linear", mine ? "bg-signal" : "bg-fg-3")}
            style={{ transform: `scaleX(${Math.min(1, Math.max(0, firstMoveLeftMs / (FIRST_MOVE_SECONDS * 1000)))})` }}
          />
        </span>
        <span className="mt-2 block text-xs text-fg-3">
          {mine ? "Move within 30 seconds or the game is aborted." : "The game is aborted if no move is made in time."}
        </span>
      </RailNotice>
    );
  } else if (row.status === "active" && opponentOffer) {
    noticeBlock = (
      <RailNotice>
        <p className="font-medium text-fg">{opponent?.username ?? "Your opponent"} offers a draw</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => callRpc("respond_draw", { accept: true })}
            className={button({ size: "sm" })}
          >
            Accept draw
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => callRpc("respond_draw", { accept: false })}
            className={button({ variant: "secondary", size: "sm" })}
          >
            Decline
          </button>
        </div>
      </RailNotice>
    );
  } else if (row.status === "active" && ownOffer) {
    noticeBlock = <RailNotice>Draw offer sent</RailNotice>;
  } else if (row.status === "active" && !mySide) {
    noticeBlock = (
      <RailNotice>
        Spectating
        {row.draw_offer && ` · ${row.draw_offer === "white" ? "White" : "Black"} has offered a draw`}
      </RailNotice>
    );
  }

  let actions: React.ReactNode = null;
  if (row.status === "active" && mySide) {
    actions = (
      <>
        <button
          type="button"
          disabled={busy || ownOffer}
          onClick={() => callRpc("offer_draw")}
          className={button({ variant: "secondary", size: "sm" })}
        >
          <Handshake className="h-3.5 w-3.5" strokeWidth={2} /> {ownOffer ? "Draw offered" : "Offer draw"}
        </button>
        {canAbort ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => callRpc("abort_game")}
            className={button({ variant: "secondary", size: "sm" })}
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} /> Abort
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (confirmResign) {
                setConfirmResign(false);
                void callRpc("resign_game");
              } else {
                setConfirmResign(true);
              }
            }}
            className={button({ variant: confirmResign ? "danger" : "secondary", size: "sm" })}
          >
            <Flag className="h-3.5 w-3.5" strokeWidth={2} /> {confirmResign ? "Confirm resign" : "Resign"}
          </button>
        )}
      </>
    );
  } else if (over) {
    actions = <PostGameActions row={row} mySide={mySide} opponent={opponent} size="sm" />;
  }

  const winner = winnerColor(row);
  const boardProps = {
    id: `online-${gameId}`,
    game: history.shown,
    theme,
    orientation,
    movableColor: (row.status === "active" && mySide && history.isLive ? (mySide === "white" ? "w" : "b") : null) as
      | "w"
      | "b"
      | null,
    onMove: handleMove,
  };

  return (
    <>
      <GameShell
        board={is3d ? <Board3D {...boardProps} /> : <ChessBoardView {...boardProps} />}
        top={strip(otherSide(orientation))}
        bottom={strip(orientation)}
        side={
          <>
            <RailHeader
              eyebrow={`Rated · ${timeControlLabel(row.time_control)}`}
              status={status}
              live={row.status === "active"}
              controls={
                <>
                  <IconButton label={`Board: ${theme.name}`} shortcut="T" onClick={nextTheme}>
                    <Palette className="h-4 w-4" strokeWidth={1.7} />
                  </IconButton>
                  <IconButton label={is3d ? "2D board" : "3D board"} shortcut="3" onClick={toggleBoardView} pressed={is3d}>
                    {is3d ? <Flat className="h-4 w-4" strokeWidth={1.7} /> : <Box className="h-4 w-4" strokeWidth={1.7} />}
                  </IconButton>
                  <IconButton label="Flip the board" shortcut="F" onClick={() => setFlipped(!flipped)} pressed={flipped}>
                    <ArrowDownUp className="h-4 w-4" strokeWidth={1.7} />
                  </IconButton>
                  <IconButton label={muted ? "Unmute" : "Mute"} shortcut="M" onClick={toggleMute}>
                    {muted ? (
                      <VolumeX className="h-4 w-4" strokeWidth={1.7} />
                    ) : (
                      <Volume2 className="h-4 w-4" strokeWidth={1.7} />
                    )}
                  </IconButton>
                </>
              }
            />
            <Scoresheet
              moves={game.history()}
              pgn={row.pgn ?? game.pgn()}
              ply={history.ply}
              isLive={history.isLive}
              onSelect={history.go}
              onLive={history.live}
              result={finished ? scoreLine(winner) : null}
              resultNote={finished ? describeResult(row).label : null}
            />
            {noticeBlock}
            {notice && (
              <RailNotice tone="alert">
                <span className="flex items-start justify-between gap-3">
                  {notice}
                  <button
                    type="button"
                    onClick={() => setNotice(null)}
                    aria-label="Dismiss"
                    className="text-danger/70 hover:text-danger"
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </button>
                </span>
              </RailNotice>
            )}
            {actions && <RailActions>{actions}</RailActions>}
          </>
        }
      />

      {over && !resultDismissed && (
        <OnlineResultModal row={row} players={seats} mySide={mySide} onClose={() => setResultDismissed(true)} />
      )}
    </>
  );
}
