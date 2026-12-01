"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Swords, X } from "lucide-react";
import { PlayerAvatar } from "@/components/ui/primitives";
import { CHALLENGE_SECONDS, colorForChallenged, type Challenge } from "@/lib/live";
import { timeControlLabel } from "@/lib/online";
import { button, cx } from "@/lib/ui";
import { useNow } from "@/lib/use-now";
import { useLive } from "./LiveProvider";

const CARD =
  "pointer-events-auto animate-toast overflow-hidden rounded-2xl border border-line-strong bg-panel/95 " +
  "shadow-[0_30px_80px_-24px_rgb(0_0_0/0.9)] backdrop-blur-xl";

function secondsLeft(challenge: Challenge, serverNow: number | null): number {
  if (serverNow === null) return CHALLENGE_SECONDS;
  return Math.max(0, Math.ceil((Date.parse(challenge.expires_at) - serverNow) / 1000));
}

/** The bar along the foot of an invite, emptying as it expires. */
function Fuse({ left }: { left: number }) {
  return (
    <div className="h-[3px] bg-line" aria-hidden="true">
      <div
        className="h-full origin-left bg-signal transition-transform duration-1000 ease-linear"
        style={{ transform: `scaleX(${Math.min(1, Math.max(0, (left - 1) / CHALLENGE_SECONDS))})` }}
      />
    </div>
  );
}

function sideNote(challenge: Challenge): string {
  const mine = colorForChallenged(challenge.color);
  return mine === "random" ? "random colours" : `you play ${mine === "white" ? "White" : "Black"}`;
}

function IncomingCard({ challenge, left }: { challenge: Challenge; left: number }) {
  const { respondChallenge } = useLive();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const from = challenge.challenger_profile;

  async function answer(accept: boolean) {
    setBusy(true);
    setError(null);
    const result = await respondChallenge(challenge.id, accept);
    setBusy(false);
    if (result.error) setError(result.error);
  }

  return (
    <div className={CARD} role="alertdialog" aria-labelledby={`invite-${challenge.id}`}>
      <div className="flex items-start gap-3 px-4 pb-3.5 pt-4">
        <PlayerAvatar rating={from.rating} size="md" />
        <div className="min-w-0 flex-1">
          <p id={`invite-${challenge.id}`} className="flex items-baseline gap-2 text-[0.9375rem] font-semibold tracking-[-0.01em] text-fg">
            <span className="truncate">{from.username}</span>
            <span className="font-mono text-xs font-normal text-fg-3">{from.rating}</span>
          </p>
          <p className="mt-0.5 text-sm text-fg-2">
            {challenge.rematch_of ? "wants a rematch" : "challenges you"} · {timeControlLabel(challenge.time_control)}
          </p>
          <p className="label mt-1.5 text-fg-3">{sideNote(challenge)}</p>
        </div>
        <span className="font-mono text-xs tabular-nums text-fg-3" aria-label={`${left} seconds left`}>
          0:{String(left).padStart(2, "0")}
        </span>
      </div>
      {error && <p className="px-4 pb-3 text-sm text-danger">{error}</p>}
      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        <button type="button" disabled={busy} onClick={() => answer(true)} className={button({ size: "sm" })}>
          <Swords className="h-3.5 w-3.5" strokeWidth={2} /> Accept
        </button>
        <button type="button" disabled={busy} onClick={() => answer(false)} className={button({ variant: "secondary", size: "sm" })}>
          Decline
        </button>
      </div>
      <Fuse left={left} />
    </div>
  );
}

function OutgoingCard({ challenge, left }: { challenge: Challenge; left: number }) {
  const { cancelChallenge } = useLive();
  const to = challenge.challenged_profile;
  return (
    <div className={CARD} role="status">
      <div className="flex items-center gap-3 px-4 py-3.5">
        <span className="sonar relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-signal/10 text-signal">
          <Swords className="h-4 w-4" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-fg">
            {challenge.rematch_of ? "Rematch offered to " : "Challenge sent to "}
            {to.username}
          </p>
          <p className="mt-0.5 font-mono text-xs text-fg-3">
            {timeControlLabel(challenge.time_control)} · waiting · 0:{String(left).padStart(2, "0")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => cancelChallenge(challenge.id)}
          className={button({ variant: "ghost", size: "sm" })}
        >
          Cancel
        </button>
      </div>
      <Fuse left={left} />
    </div>
  );
}

/**
 * Live invites and notices, pinned to the corner of every page: challenges to answer,
 * challenges waiting on an answer, and short news (a declined challenge, a new friend).
 * Rematches for the game on screen are answered in the game room instead, and invites
 * wait while you are at the board of your own live game.
 */
export default function LiveToasts() {
  const { me, challenges, clockOffset, notices, dismissNotice, currentGameId } = useLive();
  const pathname = usePathname();
  const now = useNow(1000, challenges.length > 0);
  const serverNow = now === null ? null : now + clockOffset;
  const viewingGame = pathname.startsWith("/play/") ? pathname.slice("/play/".length) : null;

  const open = challenges
    .map((c) => ({ challenge: c, left: secondsLeft(c, serverNow) }))
    .filter(
      ({ challenge, left }) =>
        left > 0 && challenge.status === "pending" && (viewingGame === null || challenge.rematch_of !== viewingGame),
    );
  // On the board of your own live game, invites wait (the server would refuse them anyway).
  // Anywhere else they show, so a stale game can never hide them.
  const atMyBoard = currentGameId !== null && viewingGame === currentGameId;
  const incoming = atMyBoard ? [] : open.filter(({ challenge }) => challenge.challenged === me?.id).slice(0, 3);
  const outgoing = open.filter(({ challenge }) => challenge.challenger === me?.id).slice(0, 2);

  if (incoming.length + outgoing.length + notices.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-stretch gap-2.5 sm:inset-x-auto sm:right-5 sm:w-[23rem]"
      aria-live="polite"
    >
      {notices.map((notice) => (
        <div key={notice.id} className={cx(CARD, "flex items-center gap-3 py-3 pl-4 pr-2")} role="status">
          <p className="min-w-0 flex-1 text-sm text-fg">{notice.text}</p>
          {notice.href && (
            <Link href={notice.href} onClick={() => dismissNotice(notice.id)} className={button({ variant: "secondary", size: "sm" })}>
              {notice.cta ?? "Open"}
            </Link>
          )}
          <button
            type="button"
            onClick={() => dismissNotice(notice.id)}
            aria-label="Dismiss"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-white/[0.06] hover:text-fg"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      ))}
      {outgoing.map(({ challenge, left }) => (
        <OutgoingCard key={challenge.id} challenge={challenge} left={left} />
      ))}
      {incoming.map(({ challenge, left }) => (
        <IncomingCard key={challenge.id} challenge={challenge} left={left} />
      ))}
    </div>
  );
}
