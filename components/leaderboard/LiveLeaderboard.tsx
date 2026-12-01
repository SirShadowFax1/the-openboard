"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { TitleCrest } from "@/components/Heraldry";
import FriendToggle from "@/components/live/FriendToggle";
import { useLive } from "@/components/live/LiveProvider";
import NumberTicker from "@/components/ui/NumberTicker";
import Reveal from "@/components/ui/Reveal";
import { LiveDot, PlayerAvatar } from "@/components/ui/primitives";
import SpotlightCard from "@/components/ui/SpotlightCard";
import { presenceOf, type PresenceStatus } from "@/lib/live";
import { BOARD_COLUMNS, BOARD_LIMIT, formatDelta, winRate, type BoardRow } from "@/lib/player";
import { createClient } from "@/lib/supabase/client";
import { openAuthorizedChannel } from "@/lib/supabase/realtime";
import { getCourtTitle } from "@/lib/titles";
import { cx } from "@/lib/ui";
import { useFlip } from "./use-flip";

const DEBOUNCE_MS = 400;
const SAFETY_NET_MS = 30_000;
const FLASH_MS = 3200;

/** Elo change since the previous fetch, by player id. */
type Flash = Record<string, number>;

function DeltaChip({ delta }: { delta: number | undefined }) {
  if (delta === undefined) return null;
  const tone = delta > 0 ? "text-win" : delta < 0 ? "text-danger" : "text-signal";
  return (
    <span
      className={cx("animate-fade font-mono text-xs font-semibold", tone)}
      aria-label={delta === 0 ? "Rating unchanged" : `Elo ${delta > 0 ? "gained" : "lost"} ${Math.abs(delta)}`}
    >
      {formatDelta(delta)}
    </span>
  );
}

/** Second, first, third: the classic podium order. */
function Podium({
  rows,
  me,
  flash,
  statusOf,
}: {
  rows: BoardRow[];
  me: string | null;
  flash: Flash;
  statusOf: (id: string) => PresenceStatus | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const top = rows.slice(0, 3);
  useFlip(ref, top.map((p) => p.id).join());
  const order = [top[1], top[0], top[2]].map((p, i) => ({ p, rank: [2, 1, 3][i] })).filter((x) => x.p);
  const heights: Record<number, string> = { 1: "sm:pb-16", 2: "sm:pb-9", 3: "sm:pb-6" };

  return (
    <div ref={ref} className="relative mt-10 grid gap-3 sm:grid-cols-3 sm:items-end">
      {order.map(({ p, rank }, i) => {
        const title = getCourtTitle(p.rating).name;
        const delta = flash[p.id];
        const status = statusOf(p.id);
        return (
          <div key={p.id} data-flip-id={p.id} className={cx(rank === 1 && "order-first sm:order-none")}>
            <Reveal delay={i * 90}>
              <SpotlightCard
                className={cx(
                  "relative overflow-hidden rounded-[22px] border bg-panel px-6 pb-6 pt-7 text-center",
                  heights[rank],
                  rank === 1 ? "border-signal/50 border-beam" : "border-line",
                )}
              >
                <span
                  className={cx(
                    "pointer-events-none absolute inset-0 transition-opacity duration-700",
                    delta === undefined ? "opacity-0" : "opacity-100",
                    delta !== undefined && (delta > 0 ? "bg-win/[0.08]" : delta < 0 ? "bg-danger/[0.08]" : "bg-signal/[0.08]"),
                  )}
                  aria-hidden="true"
                />
                <span className="label absolute left-5 top-5 text-fg-3">0{rank}</span>
                {p.id === me && <span className="label absolute right-5 top-5 text-signal">You</span>}
                <Link
                  href={`/player/${p.username}`}
                  className="block rounded-xl after:absolute after:inset-0 after:content-['']"
                >
                  <span
                    className={cx(
                      "relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl",
                      rank === 1 ? "bg-signal text-ink" : "bg-paper text-ink",
                    )}
                  >
                    <TitleCrest title={title} className="h-8 w-8" />
                    {status && status !== "offline" && (
                      <span
                        className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-panel bg-win"
                        title="Online now"
                      />
                    )}
                  </span>
                  <span className="mt-4 block truncate text-lg font-semibold tracking-[-0.02em] text-fg">
                    {p.username}
                  </span>
                </Link>
                <p className="label mt-1 text-fg-3">{title}</p>
                <p className="mt-5 font-mono text-[2.5rem] font-semibold leading-none tracking-[-0.05em] text-fg">
                  <NumberTicker value={p.rating} from={800} duration={1400} />
                </p>
                <p className="mt-2 h-4">
                  <DeltaChip delta={delta} />
                </p>
                <p className="font-mono text-xs text-fg-3">
                  {p.wins}W · {p.losses}L · {p.draws}D
                </p>
              </SpotlightCard>
            </Reveal>
          </div>
        );
      })}
    </div>
  );
}

const GRID =
  "grid grid-cols-[2.25rem_minmax(0,1fr)_5.5rem] items-center sm:grid-cols-[2.5rem_minmax(0,1fr)_6rem_4rem_5rem] md:grid-cols-[2.5rem_minmax(0,1fr)_6rem_4rem_5rem_6.5rem]";

export default function LiveLeaderboard({ initialRows, me }: { initialRows: BoardRow[]; me: string | null }) {
  const { online, me: liveMe } = useLive();
  const [rows, setRows] = useState(initialRows);
  const [flash, setFlash] = useState<Flash>({});
  const [live, setLive] = useState(false);
  const [query, setQuery] = useState("");
  const known = useRef(new Map(initialRows.map((r) => [r.id, r.rating])));
  const listRef = useRef<HTMLOListElement>(null);

  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () => rows.map((p, i) => ({ p, rank: i + 1 })).filter(({ p }) => !needle || p.username.toLowerCase().includes(needle)),
    [rows, needle],
  );
  useFlip(listRef, visible.map(({ p }) => p.id).join());

  useEffect(() => {
    const supabase = createClient();
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const refetch = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select(BOARD_COLUMNS)
        .order("rating", { ascending: false })
        .order("games_played", { ascending: false })
        .order("username", { ascending: true })
        .limit(BOARD_LIMIT);
      if (stopped || error || !data) return;
      const next = data as unknown as BoardRow[];

      const changes: Flash = {};
      for (const r of next) {
        const before = known.current.get(r.id);
        if (before !== undefined && before !== r.rating) changes[r.id] = r.rating - before;
      }
      known.current = new Map(next.map((r) => [r.id, r.rating]));
      setRows(next);

      const ids = Object.keys(changes);
      if (ids.length > 0) {
        setFlash((f) => ({ ...f, ...changes }));
        const t = setTimeout(() => {
          timers.delete(t);
          setFlash((f) => {
            const copy = { ...f };
            for (const id of ids) if (copy[id] === changes[id]) delete copy[id];
            return copy;
          });
        }, FLASH_MS);
        timers.add(t);
      }
    };

    const schedule = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => void refetch(), DEBOUNCE_MS);
    };
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") schedule();
    };

    const closeChannel = openAuthorizedChannel(supabase, () =>
      supabase
        .channel("leaderboard-games")
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "games", filter: "status=eq.finished" },
          (payload) => {
            const row = payload.new as { status?: string };
            if (row.status === "finished") schedule();
          },
        )
        .subscribe((status) => {
          if (stopped) return;
          setLive(status === "SUBSCRIBED");
          if (status === "SUBSCRIBED") schedule(); // pick up anything that ended while joining
        }),
    );

    const interval = setInterval(refreshIfVisible, SAFETY_NET_MS);
    window.addEventListener("focus", refreshIfVisible);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      stopped = true;
      clearTimeout(debounce);
      clearInterval(interval);
      timers.forEach(clearTimeout);
      window.removeEventListener("focus", refreshIfVisible);
      document.removeEventListener("visibilitychange", refreshIfVisible);
      closeChannel();
    };
  }, []);

  const statusOf = (id: string): PresenceStatus | undefined => (liveMe ? presenceOf(online, id) : undefined);
  const myIndex = me ? rows.findIndex((r) => r.id === me) : -1;
  const mine = myIndex >= 0 ? rows[myIndex] : null;

  return (
    <>
      <p className="label mt-8 flex items-center gap-2 text-fg-3" aria-live="polite">
        {live ? (
          <>
            <LiveDot /> <span className="text-win">Live</span> · updates as games end
          </>
        ) : (
          <>Updating every 30 s</>
        )}
      </p>

      <Podium rows={rows} me={me} flash={flash} statusOf={statusOf} />

      {mine && (
        <div className="mt-8 flex items-center gap-4 rounded-2xl border border-signal/40 bg-signal/[0.06] px-5 py-4">
          <span className="label text-signal">Your rank</span>
          <span className="font-mono text-2xl font-semibold tracking-[-0.04em] text-fg">#{myIndex + 1}</span>
          <span className="ml-auto flex items-baseline gap-2 font-mono text-sm text-fg-2">
            <DeltaChip delta={flash[mine.id]} />
            {mine.rating} Elo
          </span>
        </div>
      )}

      <div className="mt-6">
        <label className="relative block max-w-sm">
          <span className="sr-only">Search players</span>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3"
            strokeWidth={2}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search players"
            autoComplete="off"
            className="h-11 w-full rounded-xl border border-line-strong bg-panel pl-10 pr-3 text-sm text-fg placeholder:text-fg-3 focus:border-signal focus:outline-none"
          />
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-[22px] border border-line bg-panel">
        <div className={cx(GRID, "label border-b border-line px-5 py-3.5 text-fg-3")} aria-hidden="true">
          <span>Rank</span>
          <span>Player</span>
          <span className="text-right">Elo</span>
          <span className="hidden text-right sm:block">Games</span>
          <span className="hidden text-right sm:block">Win rate</span>
          <span className="hidden text-right md:block">W · L · D</span>
        </div>
        {visible.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-fg-3">No player matches this search</p>
        ) : (
          <ol ref={listRef} className="relative">
            {visible.map(({ p, rank }) => {
              const title = getCourtTitle(p.rating).name;
              const rate = winRate(p);
              const isMe = p.id === me;
              const delta = flash[p.id];
              const status = statusOf(p.id);
              return (
                <li
                  key={p.id}
                  data-flip-id={p.id}
                  className={cx(
                    GRID,
                    "border-b border-line bg-panel px-5 py-3 transition-colors duration-700 last:border-0 hover:bg-hover/60",
                    isMe && "shadow-[inset_2px_0_0_var(--color-signal)]",
                    isMe && delta === undefined && "bg-signal/[0.06]",
                    delta !== undefined && (delta > 0 ? "bg-win/[0.10]" : delta < 0 ? "bg-danger/[0.10]" : "bg-signal/[0.10]"),
                  )}
                >
                  <span className="font-mono text-sm text-fg-3">{String(rank).padStart(2, "0")}</span>
                  <div className="flex min-w-0 items-center gap-2">
                    <Link href={`/player/${p.username}`} className="group flex min-w-0 items-center gap-3 rounded-lg">
                      <PlayerAvatar
                        rating={p.rating}
                        size="sm"
                        status={status && status !== "offline" ? status : undefined}
                      />
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-[0.9375rem] font-semibold tracking-[-0.01em] text-fg group-hover:underline">
                          {p.username}
                          {isMe && <span className="label ml-2 text-signal">You</span>}
                        </span>
                        <span className="mt-0.5 block text-xs text-fg-3">{title}</span>
                      </span>
                    </Link>
                    <FriendToggle player={p} className="ml-auto shrink-0" />
                  </div>
                  <span className="flex items-baseline justify-end gap-2 text-right font-mono text-[0.9375rem] font-semibold text-fg">
                    <DeltaChip delta={delta} />
                    <NumberTicker value={p.rating} duration={900} />
                  </span>
                  <span className="hidden text-right font-mono text-sm text-fg-2 sm:block">{p.games_played}</span>
                  <span className="hidden text-right font-mono text-sm text-fg-2 sm:block">
                    {rate === null ? "—" : `${rate}%`}
                  </span>
                  <span className="hidden text-right font-mono text-sm text-fg-3 md:block">
                    {p.wins} · {p.losses} · {p.draws}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <p className="label mt-5 text-fg-3">
        Top {BOARD_LIMIT} · {rows.length} {rows.length === 1 ? "player" : "players"} · ratings update when each rated
        game ends
      </p>
    </>
  );
}
