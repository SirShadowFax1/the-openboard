import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthForm from "@/components/auth/AuthForm";
import { BrandMark, TitleCrest } from "@/components/Heraldry";
import { getSession } from "@/lib/profile";
import { safeNext } from "@/lib/safe-redirect";
import { COURT_TITLES } from "@/lib/titles";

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
    <main className="flex flex-1 p-3 sm:p-4">
      <div className="mx-auto grid w-full max-w-[84rem] flex-1 gap-3 lg:grid-cols-2">
        {/* Paper panel: the court you are joining. */}
        <aside className="relative hidden flex-col justify-between overflow-hidden rounded-[28px] bg-paper p-10 text-ink lg:flex">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-6 w-6 text-ink" />
            <span className="text-[1.0625rem] font-semibold tracking-[-0.03em]">The OpenBoard</span>
          </div>
          <div>
            <p className="label text-ink-2">Eight ranks · one court</p>
            <h2 className="mt-4 max-w-md text-[3.25rem] font-semibold leading-[0.95] tracking-[-0.045em]">
              Earn your <span className="accent text-[1.06em] text-signal">arms.</span>
            </h2>
            <ul className="mt-10 grid max-w-md grid-cols-4 gap-2">
              {COURT_TITLES.map((t, i) => (
                <li
                  key={t.name}
                  className="flex animate-rise flex-col items-center gap-2 rounded-2xl border border-paper-line bg-paper-2 px-1 py-4"
                  style={{ animationDelay: `${150 + i * 60}ms` }}
                >
                  <TitleCrest title={t.name} className="h-7 w-7" />
                  <span className="text-center text-[0.6875rem] font-semibold leading-tight">{t.name}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="label text-ink-2">Every member begins as a Squire · 800</p>
        </aside>

        {/* The form. */}
        <section className="flex items-center justify-center rounded-[28px] border border-line bg-panel px-5 py-14 sm:px-10">
          <div className="w-full max-w-[24rem] animate-rise">
            <AuthForm initialMode={mode} initialError={error} next={next} />
          </div>
        </section>
      </div>
    </main>
  );
}
