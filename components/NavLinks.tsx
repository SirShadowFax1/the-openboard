"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLive } from "@/components/live/LiveProvider";
import { cx } from "@/lib/ui";

const LINKS = [
  { href: "/play", label: "Play", short: "Play" },
  { href: "/friends", label: "Friends", short: "Friends" },
  { href: "/leaderboard", label: "Leaderboard", short: "Ranks" },
];

/** Pill navigation with a thumb that slides to the active page. */
export default function NavLinks() {
  const pathname = usePathname();
  const { friends } = useLive();
  const active = LINKS.findIndex(({ href }) => pathname === href || pathname.startsWith(`${href}/`));
  const waiting = friends.incoming.length;

  return (
    <div
      className="relative grid rounded-full border border-line bg-white/[0.03] p-1"
      style={{ gridTemplateColumns: `repeat(${LINKS.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute bottom-1 left-1 top-1 rounded-full bg-white/[0.09] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
          active < 0 && "opacity-0",
        )}
        style={{
          width: `calc((100% - 0.5rem) / ${LINKS.length})`,
          transform: `translateX(${Math.max(active, 0) * 100}%)`,
        }}
      />
      {LINKS.map(({ href, label, short }, i) => (
        <Link
          key={href}
          href={href}
          aria-label={href === "/friends" && waiting ? `${label}, ${waiting} new request${waiting === 1 ? "" : "s"}` : label}
          aria-current={i === active ? "page" : undefined}
          className={cx(
            "relative z-10 rounded-full px-3 py-1.5 text-center text-[0.8125rem] font-medium transition-colors md:px-4",
            i === active ? "text-fg" : "text-fg-2 hover:text-fg",
          )}
        >
          <span className="md:hidden">{short}</span>
          <span className="hidden md:inline">{label}</span>
          {href === "/friends" && waiting > 0 && (
            <span
              className="absolute -right-0.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-signal px-1 font-mono text-[0.625rem] font-semibold leading-none text-white"
              aria-hidden="true"
            >
              {waiting}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
