"use client";

import { useActionState, useState, type InputHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { signIn, signUp, type AuthFormState } from "@/app/login/actions";
import { ClubCrest } from "@/components/Heraldry";
import { button, cx } from "@/lib/ui";

type Mode = "signin" | "register";

const INITIAL: AuthFormState = { status: "idle" };

function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="text-[0.75rem] font-medium tracking-[0.04em] text-ash">{label}</span>
      <input
        {...input}
        className="mt-2 block h-11 w-full rounded-sm border border-rule-strong bg-panel-raised px-3.5 text-[0.9375rem] text-bone transition-colors placeholder:text-smoke/70 focus:border-brass focus:outline-none"
      />
      {hint && <span className="mt-1.5 block text-xs text-smoke">{hint}</span>}
    </label>
  );
}

function ErrorLine({ state }: { state: AuthFormState }) {
  if (state.status !== "error" || !state.message) return null;
  return (
    <p role="alert" className="border-l border-claret pl-3 text-sm text-claret-light">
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
  const [signUpState, signUpAction, signUpPending] = useActionState<AuthFormState, FormData>(signUp, INITIAL);

  if (mode === "register" && signUpState.status === "check-email") {
    return (
      <div className="text-center" role="status">
        <ClubCrest className="mx-auto h-10 w-10 text-brass" />
        <h1 className="mt-7 font-serif text-[2.75rem] font-medium leading-none text-bone">Check your inbox</h1>
        <p className="mt-4 text-[0.9375rem] leading-relaxed text-ash">{signUpState.message}</p>
        <button type="button" onClick={() => setMode("signin")} className={`${button({ variant: "secondary" })} mt-8`}>
          I&rsquo;ve confirmed, sign me in
        </button>
      </div>
    );
  }

  const tab = (value: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => setMode(value)}
      className={cx(
        "relative pb-3 text-sm font-medium transition-colors",
        mode === value ? "text-bone" : "text-smoke hover:text-ash",
      )}
    >
      {label}
      {mode === value && <span className="absolute inset-x-0 -bottom-px h-px bg-brass" aria-hidden="true" />}
    </button>
  );

  return (
    <div>
      <div className="text-center">
        <ClubCrest className="mx-auto h-10 w-10 text-brass" />
        <h1 className="mt-7 font-serif text-[2.75rem] font-medium leading-none text-bone">
          {mode === "signin" ? "Welcome back" : "Join the club"}
        </h1>
        <p className="mt-4 text-[0.9375rem] text-ash">
          {mode === "signin"
            ? "Sign in to take your seat at the board."
            : "Every member begins as a Squire, rated 800."}
        </p>
      </div>

      <div className="mt-10 flex justify-center gap-8 border-b border-rule" role="tablist" aria-label="Sign in or register">
        {tab("signin", "Sign in")}
        {tab("register", "Create account")}
      </div>

      {mode === "signin" ? (
        <form action={signInAction} className="mt-8 flex flex-col gap-5">
          <input type="hidden" name="next" value={next} />
          <ErrorLine state={signInState} />
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={signInState.fields?.email}
          />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
          <button type="submit" disabled={signInPending} className={`${button({ size: "lg", block: true })} mt-2`}>
            {signInPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Sign in
          </button>
        </form>
      ) : (
        <form action={signUpAction} className="mt-8 flex flex-col gap-5">
          <input type="hidden" name="next" value={next} />
          <ErrorLine state={signUpState} />
          <Field
            label="Username"
            name="username"
            autoComplete="username"
            required
            minLength={3}
            maxLength={20}
            pattern="[A-Za-z0-9_]{3,20}"
            defaultValue={signUpState.fields?.username}
            hint="3–20 letters, numbers or underscores. Shown on the court rolls."
          />
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={signUpState.fields?.email}
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            hint="At least 8 characters."
          />
          <button type="submit" disabled={signUpPending} className={`${button({ size: "lg", block: true })} mt-2`}>
            {signUpPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Create account
          </button>
        </form>
      )}
    </div>
  );
}
