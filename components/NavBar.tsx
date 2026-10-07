import Link from "next/link";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { BrandMark, TitleCrest } from "@/components/Heraldry";
import NavLinks from "@/components/NavLinks";
import LiveStatus from "@/components/live/LiveStatus";
import { getSession } from "@/lib/profile";
import { getCourtTitle } from "@/lib/titles";
import { button } from "@/lib/ui";

export default async function NavBar() {
  const session = await getSession();
  const profile = session?.profile ?? null;
  const title = profile ? getCourtTitle(profile.rating).name : null;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-night/90 backdrop-blur-xl backdrop-saturate-150">
      <nav className="mx-auto flex h-16 max-w-[84rem] items-center gap-2.5 px-4 sm:gap-6 sm:px-5 lg:px-8" aria-label="Main">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 text-fg" aria-label="The OpenBoard, home">
          <BrandMark className="h-6 w-6" />
          <span className="hidden text-[1.0625rem] font-semibold tracking-[-0.03em] md:inline">
            <span className="hidden lg:inline">The </span>OpenBoard
          </span>
        </Link>

        <div className="flex flex-1 justify-center">
          <NavLinks />
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {session ? (
            <>
              <div className="hidden md:block">
                <LiveStatus />
              </div>
              <Link
                href="/profile"
                className="flex items-center gap-2.5 rounded-full border border-line bg-white/[0.03] py-1 pl-1 pr-1 transition-colors hover:border-line-strong hover:bg-white/[0.06] lg:pr-3.5"
                title="Your profile"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-paper text-ink">
                  {title ? (
                    <TitleCrest title={title} className="h-4 w-4" />
                  ) : (
                    <span className="font-mono text-xs font-semibold">?</span>
                  )}
                </span>
                <span className="hidden items-baseline gap-2 lg:flex">
                  <span className="max-w-[7.5rem] truncate text-[0.8125rem] font-semibold tracking-[-0.01em] text-fg">
                    {profile?.username ?? session.email ?? "Member"}
                  </span>
                  {profile && <span className="font-mono text-xs text-fg-3">{profile.rating}</span>}
                </span>
              </Link>
              <form action={signOut} className="hidden sm:block">
                <button
                  type="submit"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-fg-3 transition-colors hover:bg-white/[0.06] hover:text-fg"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.7} />
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={button({ variant: "ghost", size: "sm" })}>
                Sign in
              </Link>
              <span className="hidden sm:block">
                <Link href="/login?mode=register" className={button({ variant: "paper", size: "sm" })}>
                  Create account
                </Link>
              </span>
            </>
          )}
        </div>
      </nav>
      {session && (
        <div className="md:hidden">
          <LiveStatus variant="bar" />
        </div>
      )}
    </header>
  );
}
