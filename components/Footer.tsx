import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/Heraldry";

const COLUMNS: Array<[string, Array<[string, string]>]> = [
  [
    "Play",
    [
      ["Quick play", "/play"],
      ["Friends", "/friends"],
    ],
  ],
  [
    "Compete",
    [
      ["Leaderboard", "/leaderboard"],
      ["Your profile", "/profile"],
    ],
  ],
  [
    "Account",
    [
      ["Sign in", "/login"],
      ["Create account", "/login?mode=register"],
    ],
  ],
];

const YEAR = new Date().getFullYear();

/** Paper footer: the brand, the map, and a line from Franklin. */
export default function Footer() {
  return (
    <footer className="border-t border-paper-line bg-paper text-ink">
      <div className="mx-auto w-full max-w-[84rem] px-5 pb-10 pt-16 lg:px-8">
        <div className="grid gap-12 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <BrandMark className="h-6 w-6 text-ink" />
              <span className="text-[1.0625rem] font-semibold tracking-[-0.03em]">The OpenBoard</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-2">
              Rated online chess with server-side clocks, instant Elo and eight titles to earn.
            </p>
            <Link
              href="/play"
              className="mt-6 inline-flex h-10 items-center gap-2 rounded-[10px] bg-ink px-4 text-sm font-semibold text-paper shadow-[0_3px_0_0_#000] transition-[transform,box-shadow] duration-[90ms] focus-visible:outline-ink active:translate-y-[3px] active:shadow-none"
            >
              Find a game <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
            </Link>
          </div>
          {COLUMNS.map(([heading, links]) => (
            <div key={heading}>
              <p className="label text-signal-deep">{heading}</p>
              <ul className="mt-4 space-y-2.5">
                {links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="group inline-flex items-center gap-1.5 rounded-sm text-sm text-ink-2 transition-colors hover:text-ink focus-visible:outline-ink">
                      <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-[position:0_100%] bg-no-repeat transition-[background-size] duration-300 group-hover:bg-[length:100%_1px]">
                        {label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-paper-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-ink-2">© {YEAR} The OpenBoard</p>
          <p className="label max-w-xl text-ink-2 sm:text-right">
            &ldquo;The game of chess is not merely an idle amusement.&rdquo; — Benjamin Franklin, The Morals of Chess, 1786
          </p>
        </div>
      </div>
    </footer>
  );
}
