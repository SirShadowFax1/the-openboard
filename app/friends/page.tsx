import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Footer from "@/components/Footer";
import FriendsBoard from "@/components/friends/FriendsBoard";
import { getSession } from "@/lib/profile";
import type { PlayerInfo } from "@/lib/online";
import { createClient } from "@/lib/supabase/server";
import { button } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Friends · The OpenBoard",
  description: "Add players by username, see who is online and send live challenges.",
};

/** A few strong players to start with, before anything is typed into the search. */
async function loadSuggested(me: string): Promise<PlayerInfo[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, username, rating")
    .neq("id", me)
    .order("rating", { ascending: false })
    .order("games_played", { ascending: false })
    .limit(6);
  return (data ?? []) as PlayerInfo[];
}

export default async function FriendsPage() {
  const session = await getSession();
  const suggested = session ? await loadSuggested(session.userId) : [];

  return (
    <main className="flex flex-1 flex-col">
      <div className="relative flex-1">
        <div className="checker-field pointer-events-none absolute inset-0 h-[30rem]" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-[84rem] px-5 pb-20 pt-12 lg:px-8 lg:pt-16">
          <header className="max-w-2xl animate-rise">
            <p className="label text-signal">Friends</p>
            <h1 className="mt-4 text-[clamp(2.5rem,5.5vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-balance text-fg">
              Challenge people you know
            </h1>
            <p className="mt-4 max-w-lg text-[1.0625rem] leading-relaxed text-fg-2">
              Add players by username. See who&rsquo;s online, and send a challenge that reaches them on any page.
            </p>
          </header>

          <div className="mt-10 lg:mt-12">
            {session ? (
              <FriendsBoard suggested={suggested} />
            ) : (
              <div className="max-w-xl rounded-[22px] border border-line bg-panel p-6 sm:p-7">
                <h2 className="text-xl font-semibold tracking-[-0.03em] text-fg">Sign in to add friends</h2>
                <p className="mt-2 text-sm leading-relaxed text-fg-2">
                  Friends, presence and live challenges are available to signed-in players.
                </p>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Link href="/login?next=/friends" className={button()}>
                    Sign in <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                  </Link>
                  <Link href="/login?mode=register&next=/friends" className={button({ variant: "secondary" })}>
                    Create account
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
