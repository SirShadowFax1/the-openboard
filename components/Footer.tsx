import Link from "next/link";
import { BrandMark } from "@/components/Heraldry";

const COLUMNS: Array<[string, Array<[string, string]>]> = [
  [
    "Play",
    [
      ["The lists", "/play"],
      ["Local hotseat", "/play/local"],
    ],
  ],
  [
    "Club",
    [
      ["The Royal Court", "/leaderboard"],
      ["Your standing", "/profile"],
    ],
  ],
  [
    "Members",
    [
      ["Sign in", "/login"],
      ["Join the club", "/login?mode=register"],
    ],
  ],
];

const YEAR = new Date().getFullYear();

/** Paper footer: the brand, the map, and a line from Franklin. */
export default function Footer() {
  return (
    <footer className="bg-paper text-ink">
      <div className="mx-auto w-full max-w-[84rem] px-5 pb-10 pt-16 lg:px-8">
        <div className="grid gap-12 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <BrandMark className="h-6 w-6 text-ink" />
              <span className="text-[1.0625rem] font-semibold tracking-[-0.03em]">The OpenBoard</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-2">
              A chess club for rated games, live clocks, and a court of titles earned at the board.
            </p>
          </div>
          {COLUMNS.map(([heading, links]) => (
            <div key={heading}>
              <p className="label text-signal">{heading}</p>
              <ul className="mt-4 space-y-2.5">
                {links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="text-sm text-ink-2 transition-colors hover:text-ink">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-paper-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-ink-2">© {YEAR} The OpenBoard</p>
          <p className="label text-ink-2">
            &ldquo;The game of chess is not merely an idle amusement.&rdquo; — Benjamin Franklin, The Morals of Chess, 1786
          </p>
        </div>
      </div>
    </footer>
  );
}
