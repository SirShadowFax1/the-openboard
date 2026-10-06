import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ImmortalGame from "@/components/home/ImmortalGame";
import { button } from "@/lib/ui";

const PILLARS = [
  {
    href: "/play",
    title: "Rated play",
    text: "Every move refereed by the house, clocks kept on the server, and Elo settled the moment a game ends.",
    cta: "Find a game",
  },
  {
    href: "/profile",
    title: "Court titles",
    text: "Eight ranks from Peasant to Grand Monarch, each with its own arms, won and lost at the board.",
    cta: "Your standing",
  },
  {
    href: "/leaderboard",
    title: "The Royal Court",
    text: "The club's standings, open to every member: rating, record, and the title each has earned.",
    cta: "View the court",
  },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[90rem] flex-1 px-5 lg:px-10">
      <section className="grid items-center gap-16 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-24 lg:py-24">
        <div className="max-w-xl animate-rise">
          <p className="eyebrow">The OpenBoard</p>
          <h1 className="mt-7 font-serif text-[clamp(3.5rem,8vw,6.5rem)] font-medium leading-[0.92] tracking-[-0.02em] text-bone">
            The Game
            <br />
            <span className="italic text-brass-light">of</span> Kings
          </h1>
          <p className="mt-8 max-w-md text-[1.0625rem] leading-relaxed text-ash">
            A chess club for rated games against real rivals, with clocks kept by the house and a court of titles
            earned one result at a time.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/play" className={button({ size: "lg" })}>
              Challenge a rival
            </Link>
            <Link href="/play/local" className={button({ variant: "secondary", size: "lg" })}>
              Play local hotseat
            </Link>
          </div>
        </div>
        <ImmortalGame />
      </section>

      <section className="grid border-t border-rule sm:grid-cols-3" aria-label="The club">
        {PILLARS.map((p) => (
          <Link
            key={p.title}
            href={p.href}
            className="group border-b border-rule py-9 sm:border-b-0 sm:border-l sm:px-8 sm:first:border-l-0 sm:first:pl-0"
          >
            <h2 className="font-serif text-[1.75rem] font-medium leading-tight text-bone">{p.title}</h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ash">{p.text}</p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-brass transition-colors group-hover:text-brass-light">
              {p.cta}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={1.8} />
            </span>
          </Link>
        ))}
      </section>
    </main>
  );
}
