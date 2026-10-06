import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthForm from "@/components/auth/AuthForm";
import { getSession } from "@/lib/profile";
import { safeNext } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: "Sign in · The OpenBoard",
  description: "Sign in to The OpenBoard, or create your member account.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getSession()) redirect(next);

  const mode = params.mode === "register" ? "register" : "signin";
  const error = typeof params.error === "string" ? params.error : undefined;

  return (
    <main className="flex flex-1 items-start justify-center px-5 py-16 sm:items-center">
      <div className="w-full max-w-[24rem] animate-rise">
        <AuthForm initialMode={mode} initialError={error} next={next} />
      </div>
    </main>
  );
}
