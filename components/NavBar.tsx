import Link from "next/link";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { ClubCrest, TitleCrest } from "@/components/Heraldry";
import NavLinks from "@/components/NavLinks";
import { getSession } from "@/lib/profile";
import { getCourtTitle } from "@/lib/titles";
import { button } from "@/lib/ui";

export default async function NavBar() {
  const session = await getSession();
  const profile = session?.profile ?? null;
  const title = profile ? getCourtTitle(profile.rating).name : null;

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-night/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-[90rem] items-center gap-4 px-4 sm:gap-10 sm:px-5 lg:px-10" aria-label="Main">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 text-bone">
          <ClubCrest className="h-[1.375rem] w-[1.375rem] text-brass" />
          <span className="font-serif text-[1.3125rem] font-semibold leading-none tracking-[0.005em]">
            <span className="hidden sm:inline">The </span>OpenBoard
          </span>
        </Link>

        <NavLinks />

        <div className="ml-auto flex items-center gap-1.5">
          {session ? (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-3 rounded-sm py-1.5 pl-2 pr-2 transition-colors hover:bg-white/[0.04] sm:pr-3"
                title="Your standing"
              >
                {title ? (
                  <TitleCrest title={title} className="h-5 w-5 text-brass" />
                ) : (
                  <ClubCrest className="h-5 w-5 text-smoke" />
                )}
                <span className="hidden flex-col leading-tight sm:flex">
                  <span className="max-w-[10rem] truncate text-[0.8125rem] font-medium text-bone">
                    {profile?.username ?? session.email ?? "Member"}
                  </span>
                  <span className="text-xs text-smoke tnum">
                    {profile ? `${title} · ${profile.rating}` : "Profile not found"}
                  </span>
                </span>
              </Link>
              <form action={signOut}>
                <button
                  type="submit"
                  className="flex h-9 w-9 items-center justify-center rounded-sm text-smoke transition-colors hover:bg-white/[0.04] hover:text-bone"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={button({ variant: "ghost", size: "sm" })}>
                Sign in
              </Link>
              <span className="hidden sm:block">
                <Link href="/login?mode=register" className={button({ variant: "secondary", size: "sm" })}>
                  Join the club
                </Link>
              </span>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
