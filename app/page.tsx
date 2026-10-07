import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Footer from "@/components/Footer";
import Bento, { type ClubStats } from "@/components/home/Bento";
import OpeningsMarquee from "@/components/home/OpeningsMarquee";
import ScrollProgress from "@/components/home/ScrollProgress";
import ScrollyHero from "@/components/home/ScrollyHero";
import Reveal from "@/components/ui/Reveal";
import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { button } from "@/lib/ui";

/** Live numbers for the home page. Never fails the page: empty stats if the database is unreachable. */
async function loadStats(): Promise<ClubStats> {
  try {
    const supabase = await createClient();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [top, members, live] = await Promise.all([
      supabase.from("profiles").select("id, username, rating").order("rating", { ascending: false }).limit(3),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("games").select("id", { count: "exact", head: true }).eq("status", "active").gte("created_at", since),
    ]);
    return { top: top.data ?? [], members: members.count ?? 0, live: live.count ?? 0 };
  } catch {
    return { top: [], members: 0, live: 0 };
  }
}

export default async function Home() {
  const [stats, session] = await Promise.all([loadStats(), getSession()]);

  return (
    <main className="flex-1">
      <ScrollProgress />
      <ScrollyHero />
      <OpeningsMarquee />
      <Bento stats={stats} />

      <section className="relative overflow-hidden">
        <div className="checker-field pointer-events-none absolute inset-0" aria-hidden="true" />
        <Reveal className="relative mx-auto flex w-full max-w-[84rem] flex-col items-center px-5 py-28 text-center lg:px-8 lg:py-36">
          <p className="label text-fg-3">{session ? "Quick play · friends" : "New accounts"}</p>
          <h2 className="mt-5 max-w-[12em] text-[clamp(2.75rem,7vw,6rem)] font-semibold leading-[0.95] tracking-[-0.05em] text-balance text-fg">
            {session ? "Find your next game" : "Start at 800"}
          </h2>
          <p className="mt-6 max-w-md text-[1.0625rem] leading-relaxed text-fg-2">
            {session
              ? "Quick play pairs you by rating in seconds. Or challenge a friend directly."
              : "Every new account is a Squire, rated 800. Create one and play a rated game in under a minute."}
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            {session ? (
              <>
                <Link href="/play" className={button({ size: "lg" })}>
                  Play now <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                </Link>
                <Link href="/friends" className={button({ variant: "secondary", size: "lg" })}>
                  Friends
                </Link>
              </>
            ) : (
              <>
                <Link href="/login?mode=register" className={button({ size: "lg" })}>
                  Create account <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                </Link>
                <Link href="/play" className={button({ variant: "secondary", size: "lg" })}>
                  Find a game
                </Link>
              </>
            )}
          </div>
        </Reveal>
      </section>

      <Footer />
    </main>
  );
}
