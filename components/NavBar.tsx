import Link from "next/link";
import { Crown, LogIn, LogOut, Swords, Trophy } from "lucide-react";
import { signOut } from "@/app/login/actions";
import TitleCrest from "@/components/TitleCrest";
import { getSession } from "@/lib/profile";
import { getCourtTitle } from "@/lib/titles";

export default async function NavBar() {
  const session = await getSession();
  const profile = session?.profile ?? null;

  return (
    <header className="sticky top-0 z-40 border-b border-gold/25 bg-[#120f0c]/90 backdrop-blur supports-[backdrop-filter]:bg-[#120f0c]/75">
      <nav className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 lg:px-8" aria-label="Main">
        <Link href="/" className="group flex items-center gap-2 font-display font-black tracking-wide">
          <Crown className="h-5 w-5 text-gold transition group-hover:rotate-[-8deg]" aria-hidden="true" />
          <span className="gold-text text-lg">
            <span className="hidden sm:inline">The </span>OpenBoard
          </span>
        </Link>

        <Link
          href="/play"
          className="ml-1 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 font-display text-sm text-parchment transition hover:bg-white/5 hover:text-gold-light sm:ml-2 sm:px-2.5"
        >
          <Swords className="h-4 w-4" aria-hidden="true" />
          Play
        </Link>
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 font-display text-sm text-parchment transition hover:bg-white/5 hover:text-gold-light sm:px-2.5"
        >
          <Trophy className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Leaderboard</span>
          <span className="sr-only sm:hidden">Leaderboard</span>
        </Link>

        <div className="ml-auto flex items-center gap-2">
          {session ? (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-2.5 rounded-md border border-gold/30 bg-white/[0.03] py-1 pr-3 pl-1.5 transition hover:border-gold/60 hover:bg-white/[0.06]"
                title="Your profile"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-gold/60 bg-walnut font-display text-sm font-bold text-gold-light">
                  {(profile?.username ?? session.email ?? "?").charAt(0).toUpperCase()}
                </span>
                {profile ? (
                  <span className="flex flex-col leading-tight">
                    <span className="max-w-[9rem] truncate font-display text-sm font-bold text-parchment-light">
                      {profile.username}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-parchment/75">
                      <TitleCrest title={getCourtTitle(profile.rating).name} className="h-3 w-3 text-gold" />
                      <span className="hidden sm:inline">{getCourtTitle(profile.rating).name}</span>
                      <span className="hidden text-gold/50 sm:inline" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-semibold text-gold-light tabular-nums">{profile.rating}</span>
                      <span className="sr-only">Elo</span>
                    </span>
                  </span>
                ) : (
                  <span className="text-sm text-parchment/75 italic">Profile not found</span>
                )}
              </Link>
              <form action={signOut}>
                <button
                  type="submit"
                  className="rounded-md p-2 text-parchment/70 transition hover:bg-white/5 hover:text-gold-light"
                  title="Leave the court (sign out)"
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-display text-sm text-parchment transition hover:bg-white/5 hover:text-gold-light"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign In
              </Link>
              <Link
                href="/login?mode=register"
                className="hidden rounded-md border border-gold bg-walnut px-3 py-1.5 font-display text-sm font-bold text-gold-light transition hover:bg-walnut-dark sm:inline-flex"
              >
                Join the Court
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
