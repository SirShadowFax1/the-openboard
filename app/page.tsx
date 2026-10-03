import Link from "next/link";
import { Castle, Crown, ScrollText, Shield, Swords } from "lucide-react";

const FEATURES = [
  {
    icon: Swords,
    title: "Hotseat Duels",
    text: "Two rivals, one board. Battle face to face in the great hall.",
    ready: true,
  },
  {
    icon: Shield,
    title: "Court Titles",
    text: "Rise from Peasant to Grand Monarch as your rating climbs.",
    ready: false,
  },
  {
    icon: ScrollText,
    title: "The Elo Ledger",
    text: "Every victory and defeat recorded in the royal annals.",
    ready: false,
  },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-16 sm:py-24">
      {/* Banner */}
      <section className="relative w-full max-w-3xl text-center">
        <div className="mx-auto mb-6 flex w-fit items-center gap-4 text-gold">
          <span className="h-px w-12 bg-gradient-to-r from-transparent to-gold sm:w-20" />
          <Crown className="h-10 w-10 drop-shadow-[0_0_12px_rgba(232,207,122,0.35)]" strokeWidth={1.5} aria-hidden="true" />
          <span className="h-px w-12 bg-gradient-to-l from-transparent to-gold sm:w-20" />
        </div>

        <p className="font-display text-xs tracking-[0.45em] text-parchment/70 uppercase sm:text-sm">
          Hear ye, hear ye
        </p>
        <h1 className="mt-3 font-display text-5xl leading-none font-black tracking-wide sm:text-7xl">
          <span className="gold-text drop-shadow-[0_2px_0_rgba(0,0,0,0.6)]">The OpenBoard</span>
        </h1>
        <p className="mt-4 font-display text-xl tracking-[0.2em] text-parchment uppercase sm:text-2xl">
          The Game of Kings
        </p>

        <div className="mx-auto my-8 flex max-w-md items-center gap-3 text-gold/70" aria-hidden="true">
          <span className="h-px flex-1 bg-gold/40" />
          <Castle className="h-4 w-4" />
          <span className="h-px flex-1 bg-gold/40" />
        </div>

        <p className="mx-auto max-w-xl text-xl leading-relaxed text-parchment-light/85 italic">
          Gather at the walnut table, sharpen your wits, and wage war across sixty-four squares. Here every pawn
          dreams of a crown.
        </p>

        <Link
          href="/play/local"
          className="group mt-10 inline-flex items-center gap-3 rounded-md border-2 border-gold bg-gradient-to-b from-walnut to-walnut-dark px-8 py-4 font-display text-lg font-bold tracking-wider text-gold-light shadow-[0_0_0_4px_rgba(201,162,39,0.15),0_12px_30px_rgba(0,0,0,0.6)] transition hover:-translate-y-0.5 hover:shadow-[0_0_0_6px_rgba(201,162,39,0.25),0_16px_36px_rgba(0,0,0,0.7)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          <Swords className="h-6 w-6 transition group-hover:rotate-12" aria-hidden="true" />
          Play Local Hotseat
        </Link>
      </section>

      {/* Features */}
      <section className="mt-20 grid w-full max-w-4xl gap-4 sm:grid-cols-3" aria-label="Features">
        {FEATURES.map(({ icon: Icon, title, text, ready }) => (
          <div
            key={title}
            className="relative rounded-md border border-gold/25 bg-gradient-to-b from-white/[0.04] to-transparent p-5 text-center"
          >
            {!ready && (
              <span className="absolute top-2 right-2 rounded-sm border border-gold/30 px-1.5 py-0.5 font-display text-[0.6rem] tracking-widest text-gold/70 uppercase">
                Soon
              </span>
            )}
            <Icon className="mx-auto h-7 w-7 text-gold" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="mt-3 font-display text-base font-bold text-parchment-light">{title}</h2>
            <p className="mt-1 text-parchment/75">{text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
