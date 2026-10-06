"use client";

import { useEffect, useRef, useState } from "react";

type NumberTickerProps = {
  value: number;
  /** Where the count starts the first time it scrolls into view. */
  from?: number;
  duration?: number;
  /** Prefix positive values with "+" and negatives with a true minus sign. */
  signed?: boolean;
  className?: string;
};

const easeOut = (t: number) => 1 - (1 - t) ** 4;

function format(n: number, signed: boolean) {
  const rounded = Math.round(n);
  if (!signed) return String(rounded);
  return rounded > 0 ? `+${rounded}` : rounded < 0 ? `−${Math.abs(rounded)}` : "±0";
}

/** Counts up to a number when it first scrolls into view, and between values after that. */
export default function NumberTicker({ value, from, duration = 1100, signed = false, className }: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(from ?? value);
  const current = useRef(from ?? value);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;

    const run = () => {
      const start = current.current;
      const delta = value - start;
      if (delta === 0) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const t0 = performance.now();
      const step = (now: number) => {
        const t = reduce ? 1 : Math.min(1, (now - t0) / duration);
        current.current = start + delta * easeOut(t);
        setDisplay(current.current);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };

    if (started.current) {
      run();
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          started.current = true;
          observer.disconnect();
          run();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, duration]);

  return (
    <span ref={ref} className={className} aria-label={format(value, signed)}>
      <span aria-hidden="true">{format(display, signed)}</span>
    </span>
  );
}
