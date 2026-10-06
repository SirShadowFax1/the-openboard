import type { Metadata } from "next";
import { Swords } from "lucide-react";
import LocalGame from "@/components/chess/LocalGame";

export const metadata: Metadata = {
  title: "Local Hotseat · The OpenBoard",
  description: "Two players, one board. Play a local game of chess in the great hall.",
};

export default function LocalPlayPage() {
  return (
    <main className="flex flex-1 flex-col">
      <header className="flex items-center justify-center px-4 py-3 lg:px-8">
        <h1 className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-wider sm:text-xl">
          <Swords className="h-5 w-5 text-gold" aria-hidden="true" />
          <span className="gold-text">Local Hotseat</span>
        </h1>
      </header>
      <LocalGame />
    </main>
  );
}
