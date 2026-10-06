"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/ui";

const LINKS = [
  { href: "/play", label: "Play", short: "Play" },
  { href: "/leaderboard", label: "Leaderboard", short: "Ranks" },
];

/** Pill navigation with a thumb that slides to the active page. */
export default function NavLinks() {
  const pathname = usePathname();
  const active = LINKS.findIndex(({ href }) => pathname === href || pathname.startsWith(`${href}/`));

  return (
    <div className="relative grid grid-cols-2 rounded-full border border-line bg-white/[0.03] p-1">
      <span
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-0.25rem)] rounded-full bg-white/[0.09] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
          active < 0 && "opacity-0",
        )}
        style={{ transform: `translateX(${Math.max(active, 0) * 100}%)` }}
      />
      {LINKS.map(({ href, label, short }, i) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={i === active ? "page" : undefined}
          className={cx(
            "relative z-10 rounded-full px-3.5 py-1.5 text-center text-[0.8125rem] font-medium transition-colors sm:px-4",
            i === active ? "text-fg" : "text-fg-2 hover:text-fg",
          )}
        >
          <span className="sm:hidden">{short}</span>
          <span className="hidden sm:inline">{label}</span>
        </Link>
      ))}
    </div>
  );
}
