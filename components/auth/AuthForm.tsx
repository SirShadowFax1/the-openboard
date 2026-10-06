"use client";

import { useActionState, useState, type InputHTMLAttributes } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { signIn, signUp, type AuthFormState } from "@/app/login/actions";
import { BrandMark } from "@/components/Heraldry";
import { button, cx } from "@/lib/ui";

type Mode = "signin" | "register";

const INITIAL: AuthFormState = { status: "idle" };

function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="label text-fg-3">{label}</span>
      <input
        {...input}
        className="mt-2 block h-12 w-full rounded-xl border border-line-strong bg-night px-4 text-[0.9375rem] text-fg shadow-[inset_0_2px_0_rgb(0_0_0/0.25)] transition-[border-color,box-shadow] placeholder:text-fg-3 focus:border-signal focus:shadow-[0_0_0_4px_rgb(240_90_53/0.15)] focus:outline-none"
      />
      {hint && <span className="mt-1.5 block text-xs text-fg-3">{hint}</span>}
    </label>
  );
}

function ErrorLine({ state }: { state: AuthFormState }) {
  if (state.status !== "error" || !state.message) return null;
  return (
    <p role="alert" className="rounded-xl border border-signal/40 bg-signal/10 px-3.5 py-2.5 text-sm text-signal">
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
        <BrandMark className="mx-auto h-10 w-10 text-fg" />
        <h1 className="mt-7 text-4xl font-semibold tracking-[-0.04em] text-fg">
          Check your <span className="accent text-[1.08em] text-signal">inbox.</span>
        </h1>
        <p className="mt-4 text-[0.9375rem] leading-relaxed text-fg-2">{signUpState.message}</p>
        <button type="button" onClick={() => setMode("signin")} className={`${button({ variant: "secondary" })} mt-8`}>
          I&rsquo;ve confirmed, sign me in
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[2.75rem] font-semibold leading-none tracking-[-0.045em] text-fg">
        {mode === "signin" ? (
          <>
            Welcome <span className="accent text-[1.08em] text-signal">back.</span>
          </>
        ) : (
          <>
            Join the <span className="accent text-[1.08em] text-signal">club.</span>
          </>
        )}
      </h1>
      <p className="mt-3 text-[0.9375rem] text-fg-2">
        {mode === "signin" ? "Sign in to take your seat at the board." : "Every member begins as a Squire, rated 800."}
      </p>

      <div className="relative mt-8 grid grid-cols-2 rounded-xl border border-line bg-night p-1" role="tablist" aria-label="Sign in or register">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-0.25rem)] rounded-[9px] border border-line-strong bg-raised shadow-[0_2px_0_0_#050506] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
          style={{ transform: `translateX(${mode === "signin" ? 0 : 100}%)` }}
        />
        {(
          [
            ["signin", "Sign in"],
            ["register", "Create account"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={cx(
              "relative z-10 rounded-[9px] py-2 text-sm font-semibold transition-colors",
              mode === value ? "text-fg" : "text-fg-3 hover:text-fg-2",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "signin" ? (
        <form action={signInAction} className="mt-7 flex flex-col gap-5">
          <input type="hidden" name="next" value={next} />
          <ErrorLine state={signInState} />
          <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={signInState.fields?.email} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
          <button type="submit" disabled={signInPending} className={`${button({ size: "lg", block: true })} mt-2`}>
            {signInPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Sign in
            {!signInPending && <ArrowRight className="h-4 w-4" strokeWidth={2.2} />}
          </button>
        </form>
      ) : (
        <form action={signUpAction} className="mt-7 flex flex-col gap-5">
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
          <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={signUpState.fields?.email} />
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
            {signUpPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Create account
            {!signUpPending && <ArrowRight className="h-4 w-4" strokeWidth={2.2} />}
          </button>
        </form>
      )}
    </div>
  );
}
