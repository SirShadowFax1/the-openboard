"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { safeNext } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";

export type AuthFormState = {
  status: "idle" | "error" | "check-email";
  message?: string;
  /** Echoed back so the form keeps what the player typed after an error. */
  fields?: { email?: string; username?: string };
};

const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
const MIN_PASSWORD_LENGTH = 8;

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) return "The gatekeeper does not recognise that email and password.";
  if (lower.includes("email not confirmed")) return "Your summons has not been answered. Confirm your email first.";
  if (lower.includes("already registered")) return "A player with that email already holds a place at court.";
  if (lower.includes("rate limit")) return "Too many attempts. Rest a moment, then try again.";
  return message;
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = field(formData, "email");
  const password = formData.get("password");
  if (!email || typeof password !== "string" || !password) {
    return { status: "error", message: "Enter your email and password.", fields: { email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { status: "error", message: friendlyAuthError(error.message), fields: { email } };

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = field(formData, "email");
  const username = field(formData, "username");
  const password = formData.get("password");
  const fields = { email, username };

  if (!USERNAME_PATTERN.test(username)) {
    return { status: "error", message: "Your name must be 3–20 letters, numbers or underscores.", fields };
  }
  if (!email) return { status: "error", message: "Enter an email address.", fields };
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return { status: "error", message: `Your password must be at least ${MIN_PASSWORD_LENGTH} characters.`, fields };
  }

  const supabase = await createClient();

  // Friendly early check. The signup trigger still guarantees uniqueness if two players race.
  const { data: taken } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", username.replace(/_/g, "\\_"))
    .limit(1);
  if (taken && taken.length > 0) {
    return { status: "error", message: "That name is already sworn to another player.", fields };
  }

  const origin = (await headers()).get("origin") ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext(formData.get("next")))}`,
    },
  });
  if (error) return { status: "error", message: friendlyAuthError(error.message), fields };

  // With email confirmation enabled there is no session until the link is clicked.
  if (!data.session) {
    return {
      status: "check-email",
      message: `A royal summons has been sent to ${email}. Follow its link to take your place at court.`,
      fields,
    };
  }

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
