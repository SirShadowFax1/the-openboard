"use client";

import Link from "next/link";
import ChallengeButton from "@/components/live/ChallengeButton";
import FriendToggle from "@/components/live/FriendToggle";
import { useLive } from "@/components/live/LiveProvider";
import { relationTo } from "@/lib/live";
import { PRESENCE_LABEL, presenceOf } from "@/lib/live";
import type { PlayerInfo } from "@/lib/online";
import { button, cx } from "@/lib/ui";

/** Presence, friend and challenge controls for the signed-in viewer; nothing at all when signed out. */
export default function PlayerActions({ player }: { player: PlayerInfo }) {
  const { me, online, friends, friendsLoaded } = useLive();
  if (!me) return null;

  if (me.id === player.id) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="label text-signal">This is you</span>
        <Link href="/profile" className={button({ variant: "secondary", size: "sm" })}>
          Your profile
        </Link>
      </div>
    );
  }

  const status = presenceOf(online, player.id);
  const relation = friendsLoaded ? relationTo(friends, me.id, player.id) : "none";
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="label flex items-center gap-2 text-fg-3">
        <span
          className={cx(
            "h-2 w-2 rounded-full",
            status === "online" ? "bg-win" : status === "playing" ? "bg-signal" : status === "searching" ? "bg-[#6aa6ff]" : "bg-fg-3/60",
          )}
          aria-hidden="true"
        />
        {PRESENCE_LABEL[status]}
      </span>
      <FriendToggle player={player} />
      {relation === "friend" && <ChallengeButton friend={player} presence={online[player.id]} />}
    </div>
  );
}
