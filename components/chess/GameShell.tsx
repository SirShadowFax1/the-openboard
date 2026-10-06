import type { ReactNode } from "react";
import { cx } from "@/lib/ui";

type GameShellProps = {
  board: ReactNode;
  /** The player at the top of the board (the opponent, from the viewer's side). */
  top: ReactNode;
  /** The player at the bottom of the board. */
  bottom: ReactNode;
  /** Status, chronicle, notices and controls. */
  side: ReactNode;
};

/**
 * Game room layout. Phones: opponent, board, you, then the chronicle.
 * Desktop: the board as the hero and a single right rail, clocks at its ends.
 */
export default function GameShell({ board, top, bottom, side }: GameShellProps) {
  return (
    <div className="flex-1 px-4 py-4 lg:px-10 lg:py-8">
      <div className="game-shell">
        <div data-area="top" className="lg:rounded-t-md lg:border-x lg:border-t lg:border-rule lg:bg-panel">
          {top}
        </div>
        <div data-area="board">{board}</div>
        <div data-area="bottom" className="lg:rounded-b-md lg:border-x lg:border-b lg:border-rule lg:bg-panel">
          {bottom}
        </div>
        <div
          data-area="side"
          className="flex min-h-[18rem] flex-col overflow-hidden rounded-md border border-rule bg-panel lg:min-h-0 lg:rounded-none"
        >
          {side}
        </div>
      </div>
    </div>
  );
}

/** Top of the rail: what kind of game this is, what is happening, and two small controls. */
export function RailHeader({ eyebrow, status, controls }: { eyebrow: string; status: ReactNode; controls?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-rule px-5 py-4">
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <p className="mt-1.5 truncate text-sm text-bone" aria-live="polite">
          {status}
        </p>
      </div>
      {controls && <div className="-mr-2 -mt-1 flex shrink-0 items-center">{controls}</div>}
    </div>
  );
}

export function IconButton({
  label,
  onClick,
  children,
  pressed,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className={cx(
        "flex h-8 w-8 items-center justify-center rounded-sm transition-colors hover:bg-white/[0.05] hover:text-bone",
        pressed ? "text-bone" : "text-smoke",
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
      className={cx("border-t border-rule px-5 py-4 text-sm", tone === "alert" ? "text-claret-light" : "text-ash")}
      role={tone === "alert" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}

/** The controls at the foot of the rail. */
export function RailActions({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2 border-t border-rule p-4">{children}</div>;
}
