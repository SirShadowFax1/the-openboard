import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import PlayerView from "@/components/player/PlayerView";
import {
  BOARD_COLUMNS,
  buildRatingSeries,
  escapeLike,
  headToHead,
  PLAYER_GAME_COLUMNS,
  USERNAME_PATTERN,
  type BoardRow,
  type PlayerGame,
} from "@/lib/player";
import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

type Props = PageProps<"/player/[username]">;

function parseUsername(raw: string): string | null {
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return USERNAME_PATTERN.test(value) ? value : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const name = parseUsername(username);
  return {
    title: `${name ?? "Player"} · The OpenBoard`,
    description: name ? `${name}'s Elo, rating history and recent games on The OpenBoard.` : undefined,
  };
}

type ProfileRow = BoardRow & { created_at: string };

export default async function PlayerPage({ params }: Props) {
  const { username } = await params;
  const name = parseUsername(username);
  if (!name) notFound();

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select(`${BOARD_COLUMNS}, created_at`)
    .ilike("username", escapeLike(name))
    .maybeSingle<ProfileRow>();
  if (!profile) notFound();

  const [rankResult, gamesResult, session] = await Promise.all([
    // Same order as the leaderboard: Elo, then games played, then name.
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .or(
        `rating.gt.${profile.rating},` +
          `and(rating.eq.${profile.rating},games_played.gt.${profile.games_played}),` +
          `and(rating.eq.${profile.rating},games_played.eq.${profile.games_played},username.lt.${profile.username})`,
      ),
    supabase
      .from("games")
      .select(PLAYER_GAME_COLUMNS)
      .eq("status", "finished")
      .or(`white_id.eq.${profile.id},black_id.eq.${profile.id}`)
      .order("ended_at", { ascending: false })
      .limit(500),
    getSession(),
  ]);

  const rank = (rankResult.count ?? 0) + 1;
  const newestFirst = (gamesResult.data ?? []) as unknown as PlayerGame[];
  const series = buildRatingSeries([...newestFirst].reverse(), profile.id);

  const viewer = session?.profile;
  const record = viewer && viewer.id !== profile.id ? headToHead(newestFirst, profile.id, viewer.id) : null;

  return (
    <main className="flex flex-1 flex-col">
      <PlayerView
        profile={profile}
        createdAt={profile.created_at}
        rank={rank}
        recent={newestFirst.slice(0, 20)}
        series={series}
        headToHead={record}
        viewerName={viewer?.username ?? null}
      />
      <Footer />
    </main>
  );
}
