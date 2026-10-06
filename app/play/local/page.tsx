import type { Metadata } from "next";
import LocalGame from "@/components/chess/LocalGame";

export const metadata: Metadata = {
  title: "Local Hotseat · The OpenBoard",
  description: "Two players, one board. An unrated game at the same table.",
};

export default function LocalPlayPage() {
  return (
    <main className="flex flex-1 flex-col">
      <h1 className="sr-only">Local hotseat</h1>
      <LocalGame />
    </main>
  );
}
