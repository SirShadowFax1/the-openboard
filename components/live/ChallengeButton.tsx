"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, Swords } from "lucide-react";
import type { OnlinePlayer } from "@/lib/live";
import type { PlayerInfo } from "@/lib/online";
import { button } from "@/lib/ui";
import ChallengeDialog from "./ChallengeDialog";
import { useLive } from "./LiveProvider";

/**
 * The main action for a friend: watch the game they are playing, or challenge them.
 * Available friends get the primary button; offline ones can still be asked.
 */
export default function ChallengeButton({ friend, presence }: { friend: PlayerInfo; presence: OnlinePlayer | undefined }) {
  const { currentGameId } = useLive();
  const [open, setOpen] = useState(false);

  if (presence?.status === "playing" && presence.game) {
    return (
      <Link href={`/play/${presence.game}`} className={button({ variant: "secondary", size: "sm" })}>
        <Eye className="h-3.5 w-3.5" strokeWidth={2} /> Watch
      </Link>
    );
  }

  const available = presence !== undefined;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={currentGameId !== null}
        title={currentGameId ? "Finish your game first" : `Challenge ${friend.username}`}
        className={button({ variant: available ? "primary" : "secondary", size: "sm" })}
      >
        <Swords className="h-3.5 w-3.5" strokeWidth={2} /> Challenge
      </button>
      {open && <ChallengeDialog target={friend} onClose={() => setOpen(false)} />}
    </>
  );
}
