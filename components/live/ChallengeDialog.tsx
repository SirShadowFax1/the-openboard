"use client";

import { useState, type ReactNode } from "react";
import { Swords } from "lucide-react";
import Dialog from "@/components/chess/Dialog";
import { PieceIcon } from "@/components/chess/pieces";
import SegmentedControl from "@/components/ui/SegmentedControl";
import { PlayerAvatar } from "@/components/ui/primitives";
import type { ChallengeColor } from "@/lib/live";
import { clockLabel, DEFAULT_TIME_CONTROL, TIME_CONTROLS, type PlayerInfo } from "@/lib/online";
import { getCourtTitle } from "@/lib/titles";
import { button } from "@/lib/ui";
import { useLive } from "./LiveProvider";

const COLORS: Array<{ value: ChallengeColor; label: ReactNode }> = [
  {
    value: "white",
    label: (
      <span className="flex items-center gap-1.5 text-sm font-medium">
        <PieceIcon color="w" piece="k" className="h-5 w-5" /> White
      </span>
    ),
  },
  { value: "random", label: <span className="text-sm font-medium">Random</span> },
  {
    value: "black",
    label: (
      <span className="flex items-center gap-1.5 text-sm font-medium">
        <PieceIcon color="b" piece="k" className="h-5 w-5" /> Black
      </span>
    ),
  },
];

const CLOCKS = TIME_CONTROLS.map((t) => ({
  value: String(t.seconds),
  label: (
    <span className="flex flex-col items-center">
      <span className="font-mono text-[0.9375rem] font-semibold tracking-[-0.02em]">{clockLabel(t.seconds)}</span>
      <span className="mt-0.5 text-[0.6875rem] font-medium opacity-70">{t.name}</span>
    </span>
  ),
}));

/** Choose a clock and a colour, then send a friend a live challenge. */
export default function ChallengeDialog({ target, onClose }: { target: PlayerInfo; onClose: () => void }) {
  const { sendChallenge } = useLive();
  const [seconds, setSeconds] = useState<number>(DEFAULT_TIME_CONTROL);
  const [color, setColor] = useState<ChallengeColor>("random");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    const result = await sendChallenge(target, seconds, color);
    setBusy(false);
    if (result.error) setError(result.error);
    else onClose();
  }

  return (
    <Dialog labelledBy="challenge-title" onClose={onClose} className="max-w-[30rem]">
      <div className="flex items-center gap-3.5">
        <PlayerAvatar rating={target.rating} size="lg" />
        <div className="min-w-0">
          <h2 id="challenge-title" className="truncate text-2xl font-semibold tracking-[-0.03em] text-fg">
            Challenge {target.username}
          </h2>
          <p className="mt-0.5 text-sm text-fg-2">
            {getCourtTitle(target.rating).name} · <span className="font-mono text-xs">{target.rating}</span>
          </p>
        </div>
      </div>

      <div className="mt-7 space-y-5">
        <div>
          <p className="label mb-2.5 text-fg-3">Time control</p>
          <SegmentedControl
            name="seconds"
            label="Time control"
            options={CLOCKS}
            defaultValue={String(DEFAULT_TIME_CONTROL)}
            onChange={(v) => setSeconds(Number(v))}
          />
        </div>
        <div>
          <p className="label mb-2.5 text-fg-3">You play</p>
          <SegmentedControl name="color" label="Your colour" options={COLORS} defaultValue="random" onChange={setColor} />
        </div>
      </div>

      {error && (
        <p className="mt-5 rounded-xl border border-signal/30 bg-signal/[0.06] px-3.5 py-2.5 text-sm text-signal" role="alert">
          {error}
        </p>
      )}

      <div className="mt-7 grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
        <button type="button" disabled={busy} onClick={send} className={button()}>
          <Swords className="h-4 w-4" strokeWidth={2} /> {busy ? "Sending…" : "Send challenge"}
        </button>
        <button type="button" onClick={onClose} className={button({ variant: "secondary" })}>
          Cancel
        </button>
      </div>
      <p className="mt-4 text-center text-xs text-fg-3">Rated · expires after 60 seconds</p>
    </Dialog>
  );
}
