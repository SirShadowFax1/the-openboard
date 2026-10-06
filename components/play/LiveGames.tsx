"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye } from "lucide-react";
import { LiveDot } from "@/components/ui/primitives";
import { clockLabel, loadLiveGames, type LiveGame, type PlayerInfo } from "@/lib/online";
import { createClient } from "@/lib/supabase/client";
import { button, cx } from "@/lib/ui";

const POLL_MS = 15_000;

function Side({ color, player }: { color: "w" | "b"; player: PlayerInfo | null }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span
        className={cx("h-2.5 w-2.5 shrink-0 rounded-[3px] border", color === "w" ? "border-black/20 bg-[#f7f3ea]" : "border-line-strong bg-[#25272c]")}
        aria-hidden="true"
      />
      <span className="truncate text-sm font-medium text-fg">{player?.username ?? "…"}</span>
      {player && <span className="shrink-0 font-mono text-xs text-fg-3">{player.rating}</span>}
    </span>
  );
}

/** Games being played right now, for the gallery. Refreshed while the page is open. */
export default function LiveGames({ initial }: { initial: LiveGame[] }) {
  const [games, setGames] = useState(initial);

  useEffect(() => {
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const fresh = await loadLiveGames(createClient());
      if (fresh) setGames(fresh);
    }, POLL_MS);
    return () => clearInterval(id);
  }, []);

  const shown = games;

  return (
    <section className="rounded-[22px] border border-line bg-panel">
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
        <h2 className="flex items-center gap-2.5 text-base font-semibold tracking-[-0.02em] text-fg">
          Live now
          {shown.length > 0 && <LiveDot />}
        </h2>
        <span className="label text-fg-3">{String(shown.length).padStart(2, "0")} games</span>
      </div>
      {shown.length === 0 ? (
        <div className="flex items-center gap-4 px-5 py-6">
          <span className="grid h-9 w-9 shrink-0 grid-cols-2 overflow-hidden rounded-lg border border-line" aria-hidden="true">
            <span className="bg-white/[0.06]" />
            <span />
            <span />
            <span className="bg-white/[0.06]" />
          </span>
          <p className="text-sm text-fg-3">No games on the boards right now.</p>
        </div>
      ) : (
        <ul className="p-2">
          {shown.map((game) => (
            <li key={game.id}>
              <Link
                href={`/play/${game.id}`}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.03]"
              >
                <span className="flex min-w-0 flex-col gap-1.5">
                  <Side color="w" player={game.white} />
                  <Side color="b" player={game.black} />
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-right">
                    <span className="block font-mono text-xs text-fg-2">{clockLabel(game.time_control)}</span>
                    <span className="label mt-1 block text-fg-3">Move {Math.floor(game.moves_uci.length / 2) + 1}</span>
                  </span>
                  <span className={cx(button({ variant: "ghost", size: "sm" }), "px-2.5 group-hover:text-fg")} aria-hidden="true">
                    <Eye className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

