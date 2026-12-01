"use client";

import { useSyncExternalStore } from "react";

export type BoardView = "2d" | "3d";

const KEY = "openboard.board-view";
const EVENT = "openboard:board-view";

function read(): BoardView {
  try {
    return window.localStorage.getItem(KEY) === "3d" ? "3d" : "2d";
  } catch {
    return "2d";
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

function write(view: BoardView) {
  try {
    window.localStorage.setItem(KEY, view);
  } catch {
    // Storage unavailable (private mode); the choice simply won't persist.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The viewer's 2D/3D board choice (remembered in this browser). */
export function useBoardView(): { view: BoardView; setView: (view: BoardView) => void; toggle: () => void } {
  const view = useSyncExternalStore(subscribe, read, (): BoardView => "2d");
  return { view, setView: write, toggle: () => write(read() === "3d" ? "2d" : "3d") };
}
