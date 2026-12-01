"use client";

import { useEffect, useRef } from "react";

/**
 * A border that lights up on the side facing the pointer. Place it as the last child of a
 * `relative` card with a border radius; it inherits the radius. Adapted from the "Glowing
 * Effect" component by manuarora700 (21st.dev), rewritten without a motion library: the
 * angle is a registered CSS property, so the browser does the easing.
 */
export default function GlowBorder({ proximity = 56, spread = 38 }: { proximity?: number; spread?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover)").matches) return;

    let angle = 0;
    let frame = 0;
    let last: { x: number; y: number } | null = null;

    const update = () => {
      frame = 0;
      if (!last) return;
      const { left, top, width, height } = el.getBoundingClientRect();
      const { x, y } = last;
      const inside = x > left - proximity && x < left + width + proximity && y > top - proximity && y < top + height + proximity;
      el.style.setProperty("--glow-active", inside ? "1" : "0");
      if (!inside) return;
      const target = (Math.atan2(y - (top + height / 2), x - (left + width / 2)) * 180) / Math.PI + 90;
      const delta = ((target - angle + 540) % 360) - 180;
      angle += delta;
      el.style.setProperty("--glow-start", String(angle));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onMove = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
      schedule();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [proximity]);

  return <div ref={ref} className="glow-border" style={{ "--glow-spread": spread } as React.CSSProperties} aria-hidden="true" />;
}
