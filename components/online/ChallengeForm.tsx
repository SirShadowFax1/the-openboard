"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { createChallenge, type ChallengeState } from "@/app/play/actions";
import SegmentedControl from "@/components/ui/SegmentedControl";
import { TIME_CONTROLS } from "@/lib/online";
import { button, cx } from "@/lib/ui";

const SIDES = [
  { value: "white", label: "White", swatch: "bg-[#f7f3ea] ring-black/20" },
  { value: "random", label: "Random", swatch: "bg-[linear-gradient(90deg,#f7f3ea_50%,#25272c_50%)] ring-white/25" },
  { value: "black", label: "Black", swatch: "bg-[#25272c] ring-white/25" },
] as const;

export default function ChallengeForm() {
  const [state, action, pending] = useActionState<ChallengeState, FormData>(createChallenge, {});
  const [seconds, setSeconds] = useState("300");
  const minutes = Number(seconds) / 60;

  return (
    <form action={action} className="flex flex-col gap-6">
      <div className="flex items-end justify-between rounded-2xl border border-line bg-night px-5 py-4">
        <div>
          <p className="label text-fg-3">Each side</p>
          <p className="mt-1.5 font-mono text-[2.75rem] font-semibold leading-none tracking-[-0.05em] text-fg">
            {String(minutes).padStart(2, "0")}:00
          </p>
        </div>
        <p className="label pb-1 text-signal">{TIME_CONTROLS.find((t) => String(t.seconds) === seconds)?.name}</p>
      </div>

      <fieldset>
        <legend className="label mb-2.5 text-fg-3">Time control</legend>
        <SegmentedControl
          name="seconds"
          label="Time control"
          defaultValue="300"
          onChange={setSeconds}
          size="lg"
          options={TIME_CONTROLS.map((tc) => ({
            value: String(tc.seconds),
            label: (
              <>
                <span className="text-sm font-semibold">{tc.name}</span>
                <span className="mt-0.5 font-mono text-[0.6875rem] opacity-70">{tc.minutes}+0</span>
              </>
            ),
          }))}
        />
      </fieldset>

      <fieldset>
        <legend className="label mb-2.5 text-fg-3">Play as</legend>
        <SegmentedControl
          name="side"
          label="Play as"
          defaultValue="random"
          options={SIDES.map((s) => ({
            value: s.value,
            label: (
              <span className="flex items-center gap-2 text-sm font-semibold">
                <span className={cx("h-3.5 w-3.5 rounded-full ring-1 ring-inset", s.swatch)} aria-hidden="true" />
                {s.label}
              </span>
            ),
          }))}
        />
      </fieldset>

      {state.error && (
        <p role="alert" className="rounded-xl border border-signal/40 bg-signal/10 px-3.5 py-2.5 text-sm text-signal">
          {state.error}
        </p>
      )}

      <div>
        <button type="submit" disabled={pending} className={button({ size: "lg", block: true })}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Challenge a rival
          {!pending && <ArrowRight className="h-4 w-4" strokeWidth={2.2} />}
        </button>
        <p className="mt-3 text-center text-xs leading-relaxed text-fg-3">
          You get a link to share. The clocks start once White has moved.
        </p>
      </div>
    </form>
  );
}
