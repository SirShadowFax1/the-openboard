import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Swords } from "lucide-react";
import OnlineGame from "@/components/online/OnlineGame";
import { getSession } from "@/lib/profile";
import { GAME_COLUMNS, timeControlLabel, UUID_PATTERN, type GameRow, type PlayerInfo } from "@/lib/online";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Rated Duel · The OpenBoard",
  description: "A rated game of chess at The OpenBoard. Claim the empty seat or watch from the gallery.",
};

export default async function OnlineGamePage({ params }: PageProps<"/play/[gameId]">) {
  const { gameId } = await params;
  if (!UUID_PATTERN.test(gameId)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.from("games").select(GAME_COLUMNS).eq("id", gameId).maybeSingle();
  if (!data) notFound();
  const game = data as unknown as GameRow;

  const seatIds = [game.white_id, game.black_id].filter((id): id is string => id !== null);
  const { data: players } = seatIds.length
    ? await supabase.from("profiles").select("id, username, rating").in("id", seatIds)
    : { data: [] };

  const session = await getSession();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");

  return (
    <main className="flex flex-1 flex-col">
      <header className="flex items-center justify-center px-4 py-3 lg:px-8">
        <h1 className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-wider sm:text-xl">
          <Swords className="h-5 w-5 text-gold" aria-hidden="true" />
          <span className="gold-text">Rated Duel</span>
          <span className="font-normal text-parchment/60">· {timeControlLabel(game.time_control)}</span>
        </h1>
      </header>
      <OnlineGame
        key={gameId}
        initialGame={game}
        initialPlayers={(players ?? []) as PlayerInfo[]}
        userId={session?.userId ?? null}
        shareUrl={`${proto}://${host}/play/${gameId}`}
      />
    </main>
  );
}
