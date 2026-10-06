"use client";

import { useActionState, useState } from "react";
import { KeyRound, Loader2, Mail, ScrollText, ShieldCheck, User } from "lucide-react";
import { signIn, signUp, type AuthFormState } from "@/app/login/actions";

type Mode = "signin" | "register";

const INITIAL: AuthFormState = { status: "idle" };

function Field({
  icon: Icon,
  label,
  hint,
  ...input
}: {
  icon: typeof Mail;
  label: string;
  hint?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-left">
      <span className="font-display text-xs font-bold tracking-[0.18em] text-ink-soft uppercase">{label}</span>
      <span className="mt-1 flex items-center gap-2 rounded-md border border-walnut/40 bg-[#fbf4e2] px-3 shadow-inner focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/40">
        <Icon className="h-4 w-4 shrink-0 text-walnut/70" aria-hidden="true" />
        <input
          {...input}
          className="w-full bg-transparent py-2.5 text-lg text-ink placeholder:text-ink-soft/50 focus:outline-none"
        />
      </span>
      {hint && <span className="mt-1 block text-sm text-ink-soft/80 italic">{hint}</span>}
    </label>
  );
}

function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex w-full items-center justify-center gap-2 rounded-md border-2 border-gold bg-gradient-to-b from-walnut to-walnut-dark px-4 py-3 font-display text-base font-bold tracking-wider text-gold-light shadow-[0_6px_16px_rgba(0,0,0,0.35)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-wait disabled:opacity-70"
    >
      {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

function Message({ state }: { state: AuthFormState }) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-md border px-3 py-2 text-left ${
        isError ? "border-blood/40 bg-blood/10 text-blood" : "border-walnut/40 bg-gold/20 text-ink"
      }`}
    >
      {state.message}
    </p>
  );
}

export default function AuthForm({
  initialMode,
  initialError,
  next,
}: {
  initialMode: Mode;
  initialError?: string;
  /** Where to go after signing in. */
  next: string;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [signInState, signInAction, signInPending] = useActionState<AuthFormState, FormData>(
    signIn,
    initialError ? { status: "error", message: initialError } : INITIAL,
  );
  const [signUpState, signUpAction, signUpPending] = useActionState(signUp, INITIAL);

  const tabClass = (active: boolean) =>
    `flex-1 rounded-t-md px-3 py-2.5 font-display text-sm font-bold tracking-wider transition ${
      active ? "bg-parchment-light text-ink" : "text-parchment/70 hover:text-gold-light"
    }`;

  return (
    <div className="w-full max-w-md">
      <div className="flex gap-1 px-2" role="tablist" aria-label="Sign in or register">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          className={tabClass(mode === "signin")}
          onClick={() => setMode("signin")}
        >
          Enter the Hall
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          className={tabClass(mode === "register")}
          onClick={() => setMode("register")}
        >
          Join the Court
        </button>
      </div>

      <div className="parchment relative rounded-md border-2 border-gold/60 px-6 py-7 sm:px-8">
        <div className="pointer-events-none absolute inset-1.5 rounded-sm border border-walnut/30" />

        {mode === "signin" ? (
          <form action={signInAction} className="relative flex flex-col gap-4">
            <input type="hidden" name="next" value={next} />
            <div className="text-center">
              <ShieldCheck className="mx-auto h-9 w-9 text-walnut" strokeWidth={1.5} aria-hidden="true" />
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">Return to Court</h1>
              <p className="text-ink-soft italic">State your name at the gate, traveller.</p>
            </div>
            <Message state={signInState} />
            <Field
              icon={Mail}
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              required
              defaultValue={signInState.fields?.email}
              placeholder="you@realm.com"
            />
            <Field
              icon={KeyRound}
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
            <SubmitButton pending={signInPending}>Enter the Hall</SubmitButton>
            <p className="text-center text-ink-soft">
              New to the realm?{" "}
              <button
                type="button"
                onClick={() => setMode("register")}
                className="font-semibold text-walnut underline decoration-gold underline-offset-4 hover:text-ink"
              >
                Join the court
              </button>
            </p>
          </form>
        ) : signUpState.status === "check-email" ? (
          <div className="relative flex flex-col items-center gap-3 text-center" role="status">
            <ScrollText className="h-10 w-10 text-walnut" strokeWidth={1.5} aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-ink">A Summons Is Sent</h1>
            <p className="text-lg text-ink-soft italic">{signUpState.message}</p>
            <button
              type="button"
              onClick={() => setMode("signin")}
              className="mt-2 font-semibold text-walnut underline decoration-gold underline-offset-4 hover:text-ink"
            >
              I have answered it — let me in
            </button>
          </div>
        ) : (
          <form action={signUpAction} className="relative flex flex-col gap-4">
            <input type="hidden" name="next" value={next} />
            <div className="text-center">
              <ScrollText className="mx-auto h-9 w-9 text-walnut" strokeWidth={1.5} aria-hidden="true" />
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">Join the Court</h1>
              <p className="text-ink-soft italic">Every player begins as a Squire, rated 800.</p>
            </div>
            <Message state={signUpState} />
            <Field
              icon={User}
              label="Name at Court"
              name="username"
              autoComplete="username"
              required
              minLength={3}
              maxLength={20}
              pattern="[A-Za-z0-9_]{3,20}"
              defaultValue={signUpState.fields?.username}
              placeholder="Sir_Lancelot"
              hint="3–20 letters, numbers or underscores."
            />
            <Field
              icon={Mail}
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              required
              defaultValue={signUpState.fields?.email}
              placeholder="you@realm.com"
            />
            <Field
              icon={KeyRound}
              label="Password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              hint="At least 8 characters."
            />
            <SubmitButton pending={signUpPending}>Swear Fealty</SubmitButton>
            <p className="text-center text-ink-soft">
              Already sworn in?{" "}
              <button
                type="button"
                onClick={() => setMode("signin")}
                className="font-semibold text-walnut underline decoration-gold underline-offset-4 hover:text-ink"
              >
                Enter the hall
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
