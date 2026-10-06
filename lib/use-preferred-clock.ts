"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_TIME_CONTROL, isTimeControl, type TimeControlSeconds } from "@/lib/online";

const KEY = "openboard.clock";
const EVENT = "openboard:clock";

function read(): TimeControlSeconds {
  try {
    const stored = Number(window.localStorage.getItem(KEY));
    return isTimeControl(stored) ? stored : DEFAULT_TIME_CONTROL;
  } catch {
    return DEFAULT_TIME_CONTROL;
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

/** The time control this browser last chose for quick play, and a way to change it. */
export function usePreferredClock(): [TimeControlSeconds, (seconds: TimeControlSeconds) => void] {
  const seconds = useSyncExternalStore(subscribe, read, () => DEFAULT_TIME_CONTROL);
  const set = (next: TimeControlSeconds) => {
    try {
      window.localStorage.setItem(KEY, String(next));
    } catch {
      // Storage unavailable (private mode); the choice simply won't persist.
    }
    window.dispatchEvent(new Event(EVENT));
  };
  return [seconds, set];
}
