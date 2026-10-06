import type { ReactNode } from "react";
import { LiveDot } from "@/components/ui/primitives";
import { cx } from "@/lib/ui";

type GameShellProps = {
  board: ReactNode;
  /** The player at the top of the board (the opponent, from the viewer's side). */
  top: ReactNode;
  /** The player at the bottom of the board. */
  bottom: ReactNode;
  /** Status, moves, notices and controls. */
  side: ReactNode;
};

/**
 * Game room layout. Phones: opponent, board, you, then the rail.
 * Desktop: the board as the hero and a single right rail with a clock at each end.
 */
export default function GameShell({ board, top, bottom, side }: GameShellProps) {
  return (
    <div className="flex-1 px-4 py-4 lg:px-8 lg:py-8">
      <div className="game-shell animate-rise">
        <div data-area="top" className="lg:rounded-t-2xl lg:border-x lg:border-t lg:border-line lg:bg-panel">
          {top}
        </div>
        <div data-area="board">{board}</div>
        <div data-area="bottom" className="lg:rounded-b-2xl lg:border-x lg:border-b lg:border-line lg:bg-panel">
          {bottom}
        </div>
        <div
          data-area="side"
          className="flex min-h-[18rem] flex-col overflow-hidden rounded-2xl border border-line bg-panel lg:min-h-0 lg:rounded-none"
        >
          {side}
        </div>
      </div>
    </div>
  );
}

/** Top of the rail: what kind of game this is, what is happening now, and the view controls. */
export function RailHeader({
  eyebrow,
  status,
  live = false,
  controls,
}: {
  eyebrow: string;
  status: ReactNode;
  live?: boolean;
  controls?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3.5">
      <div className="min-w-0">
        <p className="label text-fg-3">{eyebrow}</p>
        <p className="mt-1.5 flex items-center gap-2 truncate text-sm font-medium text-fg" aria-live="polite">
          {live && <LiveDot />}
          {status}
        </p>
      </div>
      {controls && <div className="-mr-1.5 flex shrink-0 items-center gap-0.5">{controls}</div>}
    </div>
  );
}

export function IconButton({
  label,
  shortcut,
  onClick,
  children,
  pressed,
}: {
  label: string;
  shortcut?: string;
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-label={label}
      aria-pressed={pressed}
      aria-keyshortcuts={shortcut}
      className={cx(
        "flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white/[0.06] hover:text-fg",
        pressed ? "text-fg" : "text-fg-3",
      )}
    >
      {children}
    </button>
  );
}

/** A band in the rail for notices (draw offers, errors, the waiting room). */
export function RailNotice({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "alert" }) {
  return (
    <div
      className={cx("border-t border-line px-4 py-3.5 text-sm", tone === "alert" ? "text-signal" : "text-fg-2")}
      role={tone === "alert" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}

/** The controls at the foot of the rail. */
export function RailActions({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2 border-t border-line p-3.5 pb-4">{children}</div>;
}
