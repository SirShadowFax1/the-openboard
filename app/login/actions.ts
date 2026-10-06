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
  if (lower.includes("invalid login credentials")) return "That email and password don’t match our records.";
  if (lower.includes("email not confirmed")) return "Please confirm your email first. The link is in your inbox.";
  if (lower.includes("already registered")) return "An account with that email already exists. Try signing in.";
  if (lower.includes("rate limit")) return "Too many attempts. Please wait a moment and try again.";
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
    return { status: "error", message: "Usernames are 3–20 letters, numbers or underscores.", fields };
  }
  if (!email) return { status: "error", message: "Enter an email address.", fields };
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return { status: "error", message: `Passwords need at least ${MIN_PASSWORD_LENGTH} characters.`, fields };
  }

  const supabase = await createClient();

  // Friendly early check. The signup trigger still guarantees uniqueness if two players race.
  const { data: taken } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", username.replace(/_/g, "\\_"))
    .limit(1);
  if (taken && taken.length > 0) {
    return { status: "error", message: "That username is taken. Please choose another.", fields };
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
      message: `We sent a confirmation link to ${email}. Open it to finish joining the club.`,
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
