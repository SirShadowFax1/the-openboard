import { Hourglass } from "lucide-react";
import TitleCrest from "@/components/TitleCrest";
import { formatClock, type PlayerInfo, type Side } from "@/lib/online";
import { getCourtTitle } from "@/lib/titles";

type PlayerBarProps = {
  side: Side;
  player: PlayerInfo | null;
  /** Rating to show (post-game rating once the game is over). */
  rating: number | null;
  clockMs: number;
  running: boolean;
  isYou: boolean;
};

export default function PlayerBar({ side, player, rating, clockMs, running, isYou }: PlayerBarProps) {
  const low = clockMs < 20_000;
  const title = rating !== null ? getCourtTitle(rating).name : null;

  return (
    <div className="flex items-center gap-3 py-1.5">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 font-display text-sm font-bold ${
          side === "white" ? "border-gold bg-parchment-light text-ink" : "border-gold bg-ink text-parchment-light"
        }`}
        aria-hidden="true"
      >
        {player ? player.username.charAt(0).toUpperCase() : "?"}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        {player ? (
          <>
            <p className="truncate font-display text-sm font-bold text-parchment-light">
              {player.username}
              {isYou && <span className="ml-1.5 text-xs font-normal text-gold/80">(you)</span>}
            </p>
            {title && (
              <p className="flex items-center gap-1.5 text-sm text-parchment/75">
                <TitleCrest title={title} className="h-3.5 w-3.5 text-gold" />
                {title}
                <span className="text-gold/50" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-gold-light tabular-nums">{rating}</span>
              </p>
            )}
          </>
        ) : (
          <p className="font-display text-sm text-parchment/60 italic">Awaiting a challenger…</p>
        )}
      </div>
      <div
        className={`flex min-w-[6.5rem] items-center justify-end gap-2 rounded-md border px-3 py-1.5 font-display text-2xl font-bold tabular-nums transition ${
          running
            ? low
              ? "border-blood bg-blood text-parchment-light shadow-[0_0_14px_rgba(139,30,30,0.6)]"
              : "border-gold bg-parchment-light text-ink shadow-[0_0_12px_rgba(232,207,122,0.35)]"
            : "border-white/10 bg-black/30 text-parchment/60"
        }`}
        role="timer"
        aria-label={`${side === "white" ? "White" : "Black"} clock`}
      >
        {running && <Hourglass className="h-4 w-4 animate-pulse" aria-hidden="true" />}
        {formatClock(clockMs)}
      </div>
    </div>
  );
}
