"use client";

import { useActionState } from "react";
import { Dices, Hourglass, Loader2, Swords } from "lucide-react";
import { createChallenge, type ChallengeState } from "@/app/play/actions";
import { TIME_CONTROLS } from "@/lib/online";

const SIDES = [
  { value: "white", label: "White", hint: "Strike first" },
  { value: "random", label: "Random", hint: "Let fate decide" },
  { value: "black", label: "Black", hint: "Answer the charge" },
] as const;

const optionClass =
  "flex cursor-pointer flex-col items-center gap-0.5 rounded-md border border-walnut/40 bg-walnut/5 px-2 py-3 text-center transition " +
  "hover:border-gold has-[:checked]:border-gold has-[:checked]:bg-gold/25 has-[:checked]:shadow-[inset_0_0_0_1px_rgba(201,162,39,0.8)] " +
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold";

export default function ChallengeForm() {
  const [state, action, pending] = useActionState<ChallengeState, FormData>(createChallenge, {});

  return (
    <form action={action} className="flex flex-col gap-5">
      <fieldset>
        <legend className="mb-2 flex items-center gap-2 font-display text-xs font-bold tracking-[0.2em] text-ink-soft uppercase">
          <Hourglass className="h-3.5 w-3.5" aria-hidden="true" /> Time Control
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {TIME_CONTROLS.map((tc) => (
            <label key={tc.seconds} className={optionClass}>
              <input
                type="radio"
                name="seconds"
                value={tc.seconds}
                defaultChecked={tc.seconds === 300}
                className="sr-only"
              />
              <span className="font-display text-2xl font-black text-ink">{tc.minutes}m</span>
              <span className="font-display text-xs font-semibold tracking-wider text-ink-soft uppercase">{tc.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 flex items-center gap-2 font-display text-xs font-bold tracking-[0.2em] text-ink-soft uppercase">
          <Dices className="h-3.5 w-3.5" aria-hidden="true" /> Your Colours
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {SIDES.map((s) => (
            <label key={s.value} className={optionClass}>
              <input type="radio" name="side" value={s.value} defaultChecked={s.value === "random"} className="sr-only" />
              <span
                className={`h-6 w-6 rounded-full border-2 border-gold ${
                  s.value === "white"
                    ? "bg-parchment-light"
                    : s.value === "black"
                      ? "bg-ink"
                      : "bg-[linear-gradient(90deg,#efe0bf_50%,#2b1d12_50%)]"
                }`}
                aria-hidden="true"
              />
              <span className="font-display text-sm font-bold text-ink">{s.label}</span>
              <span className="text-xs text-ink-soft italic">{s.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {state.error && (
        <p role="alert" className="rounded-md border border-blood/40 bg-blood/10 px-3 py-2 text-blood">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-md border-2 border-gold bg-gradient-to-b from-walnut to-walnut-dark px-4 py-3 font-display text-base font-bold tracking-wider text-gold-light shadow-[0_6px_16px_rgba(0,0,0,0.35)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Swords className="h-5 w-5" aria-hidden="true" />}
        Challenge a Rival
      </button>
    </form>
  );
}
