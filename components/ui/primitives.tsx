import { TitleCrest } from "@/components/Heraldry";
import type { PresenceStatus } from "@/lib/live";
import { getCourtTitle } from "@/lib/titles";
import { cx } from "@/lib/ui";

/** A pulsing dot for anything live. */
export function LiveDot({ tone = "win", className }: { tone?: "win" | "signal"; className?: string }) {
  const color = tone === "win" ? "bg-win" : "bg-signal";
  return (
    <span className={cx("relative inline-flex h-2 w-2 shrink-0", className)} aria-hidden="true">
      <span className={cx("absolute inset-0 animate-ping rounded-full opacity-60", color)} />
      <span className={cx("relative h-2 w-2 rounded-full", color)} />
    </span>
  );
}

const PRESENCE_COLOR: Record<PresenceStatus, string> = {
  online: "bg-win",
  searching: "bg-[#6aa6ff]",
  playing: "bg-signal",
  offline: "bg-fg-3/60",
};

/**
 * A player's crest on a paper tile, with a presence dot in the corner when `status` is given.
 * The crest follows the rating, so it always shows the current court title.
 */
export function PlayerAvatar({
  rating,
  status,
  size = "md",
  className,
}: {
  rating: number;
  status?: PresenceStatus;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const box = size === "lg" ? "h-11 w-11 rounded-[13px]" : size === "sm" ? "h-7 w-7 rounded-[8px]" : "h-9 w-9 rounded-[10px]";
  const crest = size === "lg" ? "h-6 w-6" : size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span className={cx("relative inline-flex shrink-0", className)}>
      <span className={cx("flex items-center justify-center bg-paper text-ink", box)}>
        <TitleCrest title={getCourtTitle(rating).name} className={crest} />
      </span>
      {status && (
        <span
          className={cx(
            "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-panel",
            PRESENCE_COLOR[status],
          )}
          aria-hidden="true"
        />
      )}
    </span>
  );
}
