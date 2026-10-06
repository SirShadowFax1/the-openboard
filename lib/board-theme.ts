"use client";

import { useSyncExternalStore } from "react";

export type BoardTheme = {
  id: string;
  name: string;
  light: string;
  dark: string;
  /** Overlay on the from/to squares of the last move. */
  lastMove: string;
};

export const BOARD_THEMES: readonly BoardTheme[] = [
  { id: "graphite", name: "Graphite", light: "#e7e2d8", dark: "#7b8590", lastMove: "rgb(255 196 74 / 0.5)" },
  { id: "walnut", name: "Walnut", light: "#d7ba8d", dark: "#5a3d28", lastMove: "rgb(255 205 96 / 0.42)" },
  { id: "tournament", name: "Tournament", light: "#ebe7d2", dark: "#6c8a5e", lastMove: "rgb(255 214 74 / 0.5)" },
  { id: "glacier", name: "Glacier", light: "#e4eaef", dark: "#8ca1b4", lastMove: "rgb(255 205 86 / 0.5)" },
];

const KEY = "openboard.board-theme";
const EVENT = "openboard:board-theme";

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? BOARD_THEMES[0].id;
  } catch {
    return BOARD_THEMES[0].id;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/** The viewer's board theme (remembered in this browser) and a way to cycle it. */
export function useBoardTheme(): { theme: BoardTheme; next: () => void } {
  const id = useSyncExternalStore(subscribe, read, () => BOARD_THEMES[0].id);
  const theme = BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];

  function next() {
    const index = BOARD_THEMES.indexOf(theme);
    const following = BOARD_THEMES[(index + 1) % BOARD_THEMES.length];
    try {
      window.localStorage.setItem(KEY, following.id);
    } catch {
      // Storage unavailable (private mode); the theme simply won't persist.
    }
    window.dispatchEvent(new Event(EVENT));
  }

  return { theme, next };
}
