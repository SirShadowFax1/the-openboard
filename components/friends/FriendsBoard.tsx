"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, Search, UserMinus, UserPlus, X } from "lucide-react";
import ChallengeButton from "@/components/live/ChallengeButton";
import { useLive } from "@/components/live/LiveProvider";
import { PlayerAvatar } from "@/components/ui/primitives";
import {
  byPresence,
  presenceOf,
  PRESENCE_LABEL,
  relationTo,
  usernamePattern,
  type PresenceStatus,
  type Relation,
} from "@/lib/live";
import type { PlayerInfo } from "@/lib/online";
import { createClient } from "@/lib/supabase/client";
import { getCourtTitle } from "@/lib/titles";
import { button, cx } from "@/lib/ui";

const PANEL = "rounded-[22px] border border-line bg-panel";

function PanelHead({ title, count, children }: { title: string; count?: number; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
      <h2 className="text-base font-semibold tracking-[-0.02em] text-fg">
        {title}
        {count !== undefined && count > 0 && <span className="ml-2 font-mono text-xs font-normal text-fg-3">{count}</span>}
      </h2>
      {children}
    </div>
  );
}

function Identity({ player, note, status }: { player: PlayerInfo; note?: string; status?: PresenceStatus }) {
  return (
    <>
      <PlayerAvatar rating={player.rating} status={status} />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="truncate text-sm font-semibold tracking-[-0.01em] text-fg">{player.username}</span>
          <span className="font-mono text-xs text-fg-3">{player.rating}</span>
        </p>
        <p className="mt-0.5 truncate text-xs text-fg-3">{note ?? getCourtTitle(player.rating).name}</p>
      </div>
    </>
  );
}

/** The right action for a player found by search, depending on where we stand. */
function RelationAction({ player, relation }: { player: PlayerInfo; relation: Relation }) {
  const { addFriend, answerFriend } = useLive();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<{ error: string | null }>) {
    setBusy(true);
    const result = await action();
    setBusy(false);
    setError(result.error);
  }

  if (relation === "self") return <span className="label text-fg-3">You</span>;
  if (relation === "friend")
    return (
      <span className="label flex items-center gap-1.5 text-win">
        <Check className="h-3.5 w-3.5" strokeWidth={2.2} /> Friends
      </span>
    );
  if (relation === "outgoing") return <span className="label text-fg-3">Requested</span>;
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => run(() => (relation === "incoming" ? answerFriend(player.id, true) : addFriend(player)))}
        className={button({ variant: relation === "incoming" ? "primary" : "secondary", size: "sm" })}
      >
        {relation === "incoming" ? (
          <>
            <Check className="h-3.5 w-3.5" strokeWidth={2.2} /> Accept
          </>
        ) : (
          <>
            <UserPlus className="h-3.5 w-3.5" strokeWidth={2} /> Add
          </>
        )}
      </button>
      {error && <span className="text-xs text-signal">{error}</span>}
    </span>
  );
}

type Results = { pattern: string; players: PlayerInfo[] };

function FindPlayers({ suggested }: { suggested: PlayerInfo[] }) {
  const { me, friends } = useLive();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results | null>(null);
  const pattern = usernamePattern(query);

  useEffect(() => {
    if (!pattern) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      const { data } = await createClient()
        .from("profiles")
        .select("id, username, rating")
        .ilike("username", pattern)
        .order("rating", { ascending: false })
        .limit(8);
      if (!cancelled) setResults({ pattern, players: (data ?? []) as PlayerInfo[] });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [pattern]);

  const loading = pattern !== null && results?.pattern !== pattern;
  const list = pattern ? (results?.pattern === pattern ? results.players : []) : suggested;

  return (
    <section className={PANEL}>
      <PanelHead title="Find players" />
      <div className="p-4">
        <label className="relative block">
          <span className="sr-only">Search players by name</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3" strokeWidth={2} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by username"
            autoComplete="off"
            spellCheck={false}
            className="h-11 w-full rounded-xl border border-line bg-night pl-10 pr-3.5 text-sm text-fg outline-none transition-colors placeholder:text-fg-3 focus:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal"
          />
        </label>
      </div>
      <p className="label px-5 pb-1 text-fg-3">{pattern ? (loading ? "Searching…" : `${list.length} found`) : "Suggested"}</p>
      {list.length === 0 && !loading ? (
        <p className="px-5 pb-5 pt-2 text-sm text-fg-3">{pattern ? "No player by that name." : "The club is quiet."}</p>
      ) : (
        <ul className={cx("p-2 pt-1 transition-opacity", loading && "opacity-50")}>
          {list.map((player) => (
            <li key={player.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
              <Identity player={player} />
              <RelationAction player={player} relation={relationTo(friends, me?.id ?? null, player.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Requests() {
  const { friends, answerFriend, removeFriend } = useLive();
  const [busy, setBusy] = useState<string | null>(null);
  if (friends.incoming.length + friends.outgoing.length === 0) return null;

  async function run(id: string, action: () => Promise<unknown>) {
    setBusy(id);
    await action();
    setBusy(null);
  }

  return (
    <section className={PANEL}>
      <PanelHead title="Requests" count={friends.incoming.length} />
      <ul className="p-2">
        {friends.incoming.map((player) => (
          <li key={player.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
            <Identity player={player} note="Wants to be friends" />
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={busy === player.id}
                onClick={() => run(player.id, () => answerFriend(player.id, true))}
                className={button({ size: "sm" })}
              >
                Accept
              </button>
              <button
                type="button"
                disabled={busy === player.id}
                onClick={() => run(player.id, () => answerFriend(player.id, false))}
                aria-label={`Decline ${player.username}`}
                className={cx(button({ variant: "secondary", size: "sm" }), "px-2.5")}
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </li>
        ))}
        {friends.outgoing.map((player) => (
          <li key={player.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
            <Identity player={player} note="Request sent" />
            <button
              type="button"
              disabled={busy === player.id}
              onClick={() => run(player.id, () => removeFriend(player.id))}
              className={button({ variant: "ghost", size: "sm" })}
            >
              Withdraw
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RemoveButton({ player }: { player: PlayerInfo }) {
  const { removeFriend } = useLive();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(id);
  }, [armed]);

  return (
    <button
      type="button"
      onClick={() => (armed ? void removeFriend(player.id) : setArmed(true))}
      aria-label={armed ? `Confirm removing ${player.username}` : `Remove ${player.username}`}
      title={armed ? "Click again to remove" : "Remove friend"}
      className={cx(
        "flex h-9 items-center justify-center gap-1.5 rounded-[10px] text-[0.8125rem] font-semibold transition-colors",
        armed ? "bg-signal/10 px-3 text-signal" : "w-9 text-fg-3 hover:bg-white/[0.06] hover:text-fg",
      )}
    >
      <UserMinus className="h-4 w-4" strokeWidth={1.8} />
      {armed && "Remove"}
    </button>
  );
}

function FriendsList() {
  const { friends, friendsLoaded, online } = useLive();
  const sorted = byPresence(friends.friends, online);
  const onlineCount = sorted.filter((f) => presenceOf(online, f.id) !== "offline").length;

  return (
    <section className={PANEL}>
      <PanelHead title="Your friends" count={friends.friends.length}>
        {onlineCount > 0 && <span className="label text-win">{onlineCount} online</span>}
      </PanelHead>
      {!friendsLoaded ? (
        <ul className="space-y-1 p-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-3 rounded-xl px-3 py-3">
              <span className="h-9 w-9 animate-pulse rounded-[10px] bg-white/[0.06]" />
              <span className="h-3 w-32 animate-pulse rounded bg-white/[0.06]" />
            </li>
          ))}
        </ul>
      ) : sorted.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-14 text-center">
          <span className="grid h-12 w-12 grid-cols-2 overflow-hidden rounded-xl border border-line" aria-hidden="true">
            <span className="bg-white/[0.06]" />
            <span />
            <span />
            <span className="bg-white/[0.06]" />
          </span>
          <p className="mt-5 text-[0.9375rem] font-semibold text-fg">No friends yet</p>
          <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-fg-3">
            Search for the players you know, or someone you&rsquo;ve just played. Once they accept, you can challenge them
            any time you&rsquo;re both here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {sorted.map((friend) => {
            const status = presenceOf(online, friend.id);
            return (
              <li key={friend.id} className="flex items-center gap-3 px-5 py-3.5">
                <PlayerAvatar rating={online[friend.id]?.rating ?? friend.rating} status={status} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline gap-2">
                    <span className="truncate text-[0.9375rem] font-semibold tracking-[-0.01em] text-fg">{friend.username}</span>
                    <span className="font-mono text-xs text-fg-3">{online[friend.id]?.rating ?? friend.rating}</span>
                  </p>
                  <p className={cx("mt-0.5 text-xs", status === "offline" ? "text-fg-3" : "text-fg-2")}>
                    {getCourtTitle(online[friend.id]?.rating ?? friend.rating).name} · {PRESENCE_LABEL[status]}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <ChallengeButton friend={friend} presence={online[friend.id]} />
                  <RemoveButton player={friend} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Find players, answer requests, and see (and challenge) your friends. */
export default function FriendsBoard({ suggested }: { suggested: PlayerInfo[] }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-6">
      <div className="order-2 min-w-0 lg:order-1">
        <FriendsList />
      </div>
      <div className="order-1 flex min-w-0 flex-col gap-5 lg:order-2">
        <Requests />
        <FindPlayers suggested={suggested} />
      </div>
    </div>
  );
}
