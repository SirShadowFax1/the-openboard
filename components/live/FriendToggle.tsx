"use client";

import { useState } from "react";
import { Check, UserPlus } from "lucide-react";
import { relationTo } from "@/lib/live";
import type { PlayerInfo } from "@/lib/online";
import { cx } from "@/lib/ui";
import { useLive } from "./LiveProvider";

/** A quiet add-friend control for lists of players (the leaderboard). */
export default function FriendToggle({ player, className }: { player: PlayerInfo; className?: string }) {
  const { me, friends, friendsLoaded, addFriend, answerFriend } = useLive();
  const [busy, setBusy] = useState(false);
  if (!me || !friendsLoaded) return null;

  const relation = relationTo(friends, me.id, player.id);
  if (relation === "self") return null;
  if (relation === "friend") {
    return (
      <span className={cx("label flex items-center gap-1 text-win", className)} title={`You and ${player.username} are friends`}>
        <Check className="h-3 w-3" strokeWidth={2.4} /> Friend
      </span>
    );
  }
  if (relation === "outgoing") return <span className={cx("label text-fg-3", className)}>Requested</span>;

  const incoming = relation === "incoming";
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await (incoming ? answerFriend(player.id, true) : addFriend(player));
        setBusy(false);
      }}
      title={incoming ? `Accept ${player.username}'s friend request` : `Add ${player.username} as a friend`}
      aria-label={incoming ? `Accept ${player.username}'s friend request` : `Add ${player.username} as a friend`}
      className={cx(
        "flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors disabled:opacity-40",
        incoming ? "bg-signal/10 text-signal hover:bg-signal/20" : "text-fg-3 hover:bg-white/[0.06] hover:text-fg",
        className,
      )}
    >
      <UserPlus className="h-3.5 w-3.5" strokeWidth={2} />
      <span className={incoming ? undefined : "hidden sm:inline"}>{incoming ? "Accept" : "Add"}</span>
    </button>
  );
}
