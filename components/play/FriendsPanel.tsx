"use client";

import Link from "next/link";
import { ArrowUpRight, UserPlus } from "lucide-react";
import ChallengeButton from "@/components/live/ChallengeButton";
import { useLive } from "@/components/live/LiveProvider";
import { PlayerAvatar } from "@/components/ui/primitives";
import { byPresence, presenceOf, PRESENCE_LABEL } from "@/lib/live";
import { button, cx } from "@/lib/ui";

const MAX_SHOWN = 6;

/** The friends worth challenging right now, on the play page. */
export default function FriendsPanel() {
  const { me, friends, friendsLoaded, online } = useLive();
  const available = byPresence(
    friends.friends.filter((f) => presenceOf(online, f.id) !== "offline"),
    online,
  );
  const offline = friends.friends.length - available.length;

  return (
    <section className="rounded-[22px] border border-line bg-panel">
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
        <h2 className="text-base font-semibold tracking-[-0.02em] text-fg">
          Friends online
          {available.length > 0 && <span className="ml-2 font-mono text-xs font-normal text-fg-3">{available.length}</span>}
        </h2>
        {me && (
          <Link href="/friends" className="label flex items-center gap-1 text-fg-3 transition-colors hover:text-fg">
            All friends <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
          </Link>
        )}
      </div>

      {!me ? (
        <p className="px-5 py-6 text-sm leading-relaxed text-fg-3">
          Members can add friends, see who&rsquo;s online and send live challenges.
        </p>
      ) : !friendsLoaded ? (
        <ul className="space-y-1 p-2" aria-hidden="true">
          {[0, 1].map((i) => (
            <li key={i} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
              <span className="h-9 w-9 animate-pulse rounded-[10px] bg-white/[0.06]" />
              <span className="h-3 w-28 animate-pulse rounded bg-white/[0.06]" />
            </li>
          ))}
        </ul>
      ) : available.length === 0 ? (
        <div className="px-5 py-6">
          <p className="text-sm leading-relaxed text-fg-3">
            {friends.friends.length === 0
              ? "No friends yet. Find the players you like to face and add them."
              : `None of your ${offline === 1 ? "friend is" : `${offline} friends are`} online right now.`}
          </p>
          <Link href="/friends" className={cx(button({ variant: "secondary", size: "sm" }), "mt-4")}>
            <UserPlus className="h-3.5 w-3.5" strokeWidth={2} /> Find players
          </Link>
        </div>
      ) : (
        <ul className="p-2">
          {available.slice(0, MAX_SHOWN).map((friend) => {
            const status = presenceOf(online, friend.id);
            return (
              <li key={friend.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.025]">
                <PlayerAvatar rating={friend.rating} status={status} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline gap-2">
                    <span className="truncate text-sm font-semibold tracking-[-0.01em] text-fg">{friend.username}</span>
                    <span className="font-mono text-xs text-fg-3">{online[friend.id]?.rating ?? friend.rating}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-fg-3">{PRESENCE_LABEL[status]}</p>
                </div>
                <ChallengeButton friend={friend} presence={online[friend.id]} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
