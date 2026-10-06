import type { Metadata } from "next";
import Footer from "@/components/Footer";
import FriendsPanel from "@/components/play/FriendsPanel";
import LiveGames from "@/components/play/LiveGames";
import QuickPlay from "@/components/play/QuickPlay";
import Reveal from "@/components/ui/Reveal";
import { loadLiveGames } from "@/lib/online";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Play · The OpenBoard",
  description: "Pick a clock and get paired for a rated game, challenge a friend, or watch a game in progress.",
};

export default async function PlayPage() {
  const games = (await loadLiveGames(await createClient())) ?? [];

  return (
    <main className="flex flex-1 flex-col">
      <div className="relative flex-1">
        <div className="checker-field pointer-events-none absolute inset-0 h-[30rem]" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-[84rem] px-5 pb-20 pt-12 lg:px-8 lg:pt-16">
          <header className="max-w-2xl animate-rise">
            <p className="label text-signal">Rated play</p>
            <h1 className="mt-4 text-[clamp(2.5rem,5.5vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-balance text-fg">
              Find a game
            </h1>
            <p className="mt-4 max-w-lg text-[1.0625rem] leading-relaxed text-fg-2">
              Choose a clock and join the queue. You&rsquo;ll be paired with the nearest rating waiting, usually within
              seconds.
            </p>
          </header>

          <div className="mt-10 grid gap-5 lg:mt-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-6">
            <Reveal>
              <QuickPlay />
            </Reveal>
            <div className="flex min-w-0 flex-col gap-5">
              <Reveal delay={60}>
                <FriendsPanel />
              </Reveal>
              <Reveal delay={120}>
                <LiveGames initial={games} />
              </Reveal>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
