"use client";

import { useRef, type HTMLAttributes, type PointerEvent } from "react";
import { cx } from "@/lib/ui";

type SpotlightCardProps = HTMLAttributes<HTMLDivElement> & {
  /** Colour of the light that follows the pointer. */
  spot?: string;
};

/**
 * A surface with a soft light that follows the pointer. The position is written to CSS
 * variables directly, so moving the mouse never re-renders React.
 */
export default function SpotlightCard({ spot, className, style, onPointerMove, children, ...rest }: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  function handleMove(event: PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      el.style.setProperty("--my", `${event.clientY - rect.top}px`);
    }
    onPointerMove?.(event);
  }

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      className={cx("spotlight", className)}
      style={spot ? ({ ...style, "--spot": spot } as React.CSSProperties) : style}
      {...rest}
    >
      {children}
    </div>
  );
}
