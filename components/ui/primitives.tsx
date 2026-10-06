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

/**
 * A headline whose last word is set in the italic serif: "The Crown *Falls*".
 * The serif runs a little small beside the sans, so it is scaled up to match.
 */
export function AccentTitle({ text, className }: { text: string; className?: string }) {
  const cut = text.lastIndexOf(" ");
  if (cut < 0) return <span className={cx("accent", className)}>{text}</span>;
  return (
    <span className={className}>
      {text.slice(0, cut)} <span className="accent text-[1.08em]">{text.slice(cut + 1)}</span>
    </span>
  );
}
