"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";

/**
 * Browsing a game's history. `ply` is the number of moves applied to the position shown;
 * null means "live" (the latest position). Moving off the end returns to live.
 */
export function useHistoryView(game: Chess) {
  const total = game.history().length;
  const [ply, setPly] = useState<number | null>(null);
  const viewing = ply !== null && ply < total ? ply : null;

  const shown = useMemo(() => {
    if (viewing === null) return game;
    const position = new Chess();
    for (const move of game.history({ verbose: true }).slice(0, viewing)) {
      position.move({ from: move.from, to: move.to, promotion: move.promotion });
    }
    return position;
  }, [game, viewing]);

  const current = viewing ?? total;
  const go = (target: number) => setPly(target >= total ? null : Math.max(0, target));

  return {
    /** The position to draw. */
    shown,
    /** Moves applied to the shown position. */
    ply: current,
    total,
    isLive: viewing === null,
    go,
    back: () => go(current - 1),
    forward: () => go(current + 1),
    start: () => go(0),
    live: () => setPly(null),
  };
}

type Shortcuts = Partial<Record<"f" | "m" | "t" | "ArrowLeft" | "ArrowRight" | "Home" | "End", () => void>>;

/** Single-key shortcuts for the game room. Ignored while typing in a field. */
export function useGameShortcuts(shortcuts: Shortcuts) {
  const latest = useRef(shortcuts);
  useEffect(() => {
    latest.current = shortcuts;
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const key = event.key.length === 1 ? (event.key.toLowerCase() as keyof Shortcuts) : (event.key as keyof Shortcuts);
      const action = latest.current[key];
      if (action) {
        event.preventDefault();
        action();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
