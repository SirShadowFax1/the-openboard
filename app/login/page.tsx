import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthForm from "@/components/auth/AuthForm";
import { getSession } from "@/lib/profile";
import { safeNext } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: "Enter the Court · The OpenBoard",
  description: "Sign in or create your player account.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getSession()) redirect(next);

  const mode = params.mode === "register" ? "register" : "signin";
  const error = typeof params.error === "string" ? params.error : undefined;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <AuthForm initialMode={mode} initialError={error} next={next} />
    </main>
  );
}
