"use client";

import { useEffect, useState } from "react";
import { formatClock } from "@/lib/online";
import { cx } from "@/lib/ui";

const START = 5 * 60_000;

/** Two chess clocks trading turns, to show the house clock at work. */
export default function ClockDemo() {
  const [state, setState] = useState({ white: START - 41_300, black: START - 52_800, turn: "white" as "white" | "black" });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last = performance.now();
    let sinceSwitch = 0;
    const id = setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      sinceSwitch += dt;
      const switchTurn = sinceSwitch > 2600;
      if (switchTurn) sinceSwitch = 0;
      setState((s) => {
        const next = { ...s, [s.turn]: s[s.turn] - dt };
        if (next[s.turn] < 15_000) next[s.turn] = START - 30_000; // loop the demo
        return switchTurn ? { ...next, turn: s.turn === "white" ? "black" : "white" } : next;
      });
    }, 100);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="grid grid-cols-2 gap-3" aria-hidden="true">
      {(["white", "black"] as const).map((side) => {
        const running = state.turn === side;
        return (
          <div
            key={side}
            className={cx(
              "rounded-xl border px-4 py-3 transition-colors duration-300",
              running ? "border-ink bg-ink text-paper" : "border-paper-line bg-paper text-ink-2",
            )}
          >
            <p className="label flex items-center justify-between">
              {side}
              {running && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-signal" />}
            </p>
            <p className="mt-2 font-mono text-[2rem] font-semibold leading-none tracking-[-0.03em]">
              {formatClock(state[side])}
            </p>
            <div className={cx("mt-3 h-[2px] rounded-full", running ? "bg-paper/15" : "bg-paper-line")}>
              <div
                className={cx("h-full rounded-full", running ? "bg-signal" : "bg-ink-2/50")}
                style={{ width: `${(state[side] / START) * 100}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
