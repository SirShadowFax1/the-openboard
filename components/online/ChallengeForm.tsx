"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { createChallenge, type ChallengeState } from "@/app/play/actions";
import { TIME_CONTROLS } from "@/lib/online";
import { button, cx } from "@/lib/ui";

const SIDES = [
  { value: "white", label: "White" },
  { value: "random", label: "Random" },
  { value: "black", label: "Black" },
] as const;

const TILE =
  "group relative flex cursor-pointer flex-col items-center rounded-sm border border-rule px-2 transition-colors " +
  "hover:border-rule-strong has-[:checked]:border-bone/45 has-[:checked]:bg-panel-raised " +
  "has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brass";

function Legend({ children }: { children: React.ReactNode }) {
  return <legend className="mb-3 text-[0.75rem] font-medium tracking-[0.04em] text-ash">{children}</legend>;
}

export default function ChallengeForm() {
  const [state, action, pending] = useActionState<ChallengeState, FormData>(createChallenge, {});

  return (
    <form action={action} className="mt-6 flex flex-col gap-7">
      <fieldset>
        <Legend>Time control</Legend>
        <div className="grid grid-cols-3 gap-2">
          {TIME_CONTROLS.map((tc) => (
            <label key={tc.seconds} className={cx(TILE, "py-4")}>
              <input type="radio" name="seconds" value={tc.seconds} defaultChecked={tc.seconds === 300} className="sr-only" />
              <span className="font-serif text-[2.5rem] font-medium leading-none text-ash transition-colors group-has-[:checked]:text-bone tnum">
                {tc.minutes}
              </span>
              <span className="mt-2 text-xs text-smoke transition-colors group-has-[:checked]:text-ash">
                {tc.name} · {tc.minutes}+0
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <Legend>Play as</Legend>
        <div className="grid grid-cols-3 gap-2">
          {SIDES.map((side) => (
            <label key={side.value} className={cx(TILE, "gap-2.5 py-3.5")}>
              <input type="radio" name="side" value={side.value} defaultChecked={side.value === "random"} className="sr-only" />
              <span
                className={cx(
                  "h-5 w-5 rounded-full ring-1 ring-inset",
                  side.value === "white" && "bg-[#f2ebdd] ring-black/20",
                  side.value === "black" && "bg-[#221c17] ring-bone/30",
                  side.value === "random" && "bg-[linear-gradient(90deg,#f2ebdd_50%,#221c17_50%)] ring-bone/30",
                )}
                aria-hidden="true"
              />
              <span className="text-sm text-ash transition-colors group-has-[:checked]:text-bone">{side.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {state.error && (
        <p role="alert" className="border-l border-claret pl-3 text-sm text-claret-light">
          {state.error}
        </p>
      )}

      <div>
        <button type="submit" disabled={pending} className={button({ size: "lg", block: true })}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Challenge a rival
        </button>
        <p className="mt-3 text-center text-xs leading-relaxed text-smoke">
          You will get a link to share. The clocks start once White has moved.
        </p>
      </div>
    </form>
  );
}
