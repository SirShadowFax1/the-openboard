import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import OnlineGame from "@/components/online/OnlineGame";
import { getSession } from "@/lib/profile";
import { GAME_COLUMNS, UUID_PATTERN, type GameRow, type PlayerInfo } from "@/lib/online";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Rated Game · The OpenBoard",
  description: "A rated game at The OpenBoard. Take the empty seat, or watch from the gallery.",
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
      <h1 className="sr-only">Rated game</h1>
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
