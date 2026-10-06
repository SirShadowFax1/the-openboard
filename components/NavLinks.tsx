"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/ui";

const LINKS = [
  { href: "/play", label: "Play", short: "Play" },
  { href: "/leaderboard", label: "Leaderboard", short: "Ranks" },
];

export default function NavLinks() {
  const pathname = usePathname();
  return (
    <div className="flex items-center gap-4 sm:gap-7">
      {LINKS.map(({ href, label, short }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "relative flex h-16 items-center text-[0.8125rem] font-medium tracking-[0.02em] transition-colors",
              active ? "text-bone" : "text-ash hover:text-bone",
            )}
          >
            <span className="sm:hidden">{short}</span>
            <span className="hidden sm:inline">{label}</span>
            {active && <span className="absolute inset-x-0 -bottom-px h-px bg-brass" aria-hidden="true" />}
          </Link>
        );
      })}
    </div>
  );
}
