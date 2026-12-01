"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RotateCcw, Swords } from "lucide-react";
import { useLive } from "@/components/live/LiveProvider";
import { clockLabel, otherSide, type GameRow, type PlayerInfo, type Side } from "@/lib/online";
import { button, cx } from "@/lib/ui";
import { useNow } from "@/lib/use-now";

type PostGameActionsProps = {
  row: GameRow;
  mySide: Side | null;
  opponent: PlayerInfo | null;
  size?: "sm" | "md";
};

/**
 * What to do when a game is over: offer (or answer) a rematch with colours reversed, or go
 * straight back into the queue at the same clock. Spectators get a way to find their own game.
 */
export default function PostGameActions({ row, mySide, opponent, size = "md" }: PostGameActionsProps) {
  const { me, challenges, clockOffset, sendChallenge, respondChallenge, cancelChallenge, startSearch, currentGameId } =
    useLive();
  const router = useRouter();
  const now = useNow(1000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!mySide || !opponent || !me) {
    return (
      <Link href="/play" className={cx(button({ size }), "col-span-2")}>
        Find a game
      </Link>
    );
  }

  const serverNow = now === null ? null : now + clockOffset;
  const rematch = challenges.find(
    (c) =>
      c.rematch_of === row.id &&
      c.status === "pending" &&
      (serverNow === null || Date.parse(c.expires_at) > serverNow),
  );
  const incoming = rematch?.challenged === me.id ? rematch : null;
  const outgoing = rematch?.challenger === me.id ? rematch : null;
  const left = rematch && serverNow !== null ? Math.max(0, Math.ceil((Date.parse(rematch.expires_at) - serverNow) / 1000)) : null;
  const inAnotherGame = currentGameId !== null && currentGameId !== row.id;

  async function run(action: () => Promise<{ error: string | null }>) {
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    setError(result.error);
  }

  function newGame() {
    startSearch(row.time_control);
    router.push("/play");
  }

  const newGameButton = (
    <button
      type="button"
      onClick={newGame}
      disabled={inAnotherGame}
      className={button({ variant: "secondary", size })}
    >
      New {clockLabel(row.time_control)}
    </button>
  );

  return (
    <>
      {incoming ? (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => respondChallenge(incoming.id, true))}
            className={button({ size })}
          >
            <Swords className="h-4 w-4" strokeWidth={2} /> Accept rematch
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => respondChallenge(incoming.id, false))}
            className={button({ variant: "secondary", size })}
          >
            Decline
          </button>
        </>
      ) : outgoing ? (
        <>
          <button
            type="button"
            onClick={() => cancelChallenge(outgoing.id)}
            title="Withdraw the rematch offer"
            className={cx(button({ variant: "secondary", size }), "border-signal/40")}
          >
            <span className="sonar relative h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
            Offered{left !== null && <span className="font-mono text-xs font-normal text-fg-3">0:{String(left).padStart(2, "0")}</span>}
          </button>
          {newGameButton}
        </>
      ) : (
        <>
          <button
            type="button"
            disabled={busy || inAnotherGame}
            onClick={() => run(() => sendChallenge(opponent, row.time_control, otherSide(mySide), row.id))}
            className={button({ size })}
          >
            <RotateCcw className="h-4 w-4" strokeWidth={2} /> Rematch
          </button>
          {newGameButton}
        </>
      )}
      {incoming && (
        <p className="col-span-2 text-center text-xs text-fg-3">
          {opponent.username} wants a rematch{left !== null && ` · ${left}s`}
        </p>
      )}
      {error && (
        <p className="col-span-2 text-center text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
