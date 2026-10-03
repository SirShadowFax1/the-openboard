import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Swords } from "lucide-react";
import LocalGame from "@/components/chess/LocalGame";

export const metadata: Metadata = {
  title: "Local Hotseat · The OpenBoard",
  description: "Two players, one board. Play a local game of chess in the great hall.",
};

export default function LocalPlayPage() {
  return (
    <main className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 px-4 py-3 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-md px-2 py-1 font-display text-sm text-parchment transition hover:bg-white/5 hover:text-gold-light"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          The OpenBoard
        </Link>
        <h1 className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-wider sm:text-xl">
          <Swords className="h-5 w-5 text-gold" aria-hidden="true" />
          <span className="gold-text">Local Hotseat</span>
        </h1>
        <span className="hidden w-[9.5rem] sm:block" aria-hidden="true" />
      </header>
      <LocalGame />
    </main>
  );
}
