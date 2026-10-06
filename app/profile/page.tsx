import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, Crown, Shield, Swords } from "lucide-react";
import { getSession } from "@/lib/profile";
import { BASE_RATING, kFactor, PROVISIONAL_GAMES } from "@/lib/rating";
import { COURT_TITLES, getCourtTitle, nextCourtTitle } from "@/lib/titles";

export const metadata: Metadata = {
  title: "Your Standing · The OpenBoard",
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-walnut/25 bg-walnut/5 px-3 py-3 text-center">
      <p className="font-display text-2xl font-bold text-ink tabular-nums">{value}</p>
      <p className="font-display text-[0.65rem] font-bold tracking-[0.2em] text-ink-soft uppercase">{label}</p>
    </div>
  );
}

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const { profile } = session;
  if (!profile) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="parchment max-w-md rounded-md border-2 border-gold/60 px-6 py-7 text-center">
          <AlertTriangle className="mx-auto h-9 w-9 text-blood" aria-hidden="true" />
          <h1 className="mt-2 font-display text-2xl font-bold text-ink">No Profile on Record</h1>
          <p className="mt-2 text-ink-soft">
            You are signed in, but no player profile exists for this account. Run{" "}
            <code className="rounded bg-walnut/10 px-1">supabase/schema.sql</code> in the Supabase SQL editor, then
            register a new account.
          </p>
        </div>
      </main>
    );
  }

  const title = getCourtTitle(profile.rating);
  const next = nextCourtTitle(profile.rating);
  const progress = next
    ? Math.min(100, Math.max(0, ((profile.rating - title.minRating) / (next.title.minRating - title.minRating)) * 100))
    : 100;
  const winRate = profile.games_played ? Math.round((profile.wins / profile.games_played) * 100) : null;
  const provisionalLeft = Math.max(0, PROVISIONAL_GAMES - profile.games_played);
  const joined = new Date(profile.created_at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-10 lg:flex-row lg:items-start">
      {/* Standing */}
      <section className="parchment relative flex-1 rounded-md border-2 border-gold/60 px-6 py-7 sm:px-8">
        <div className="pointer-events-none absolute inset-1.5 rounded-sm border border-walnut/30" />
        <div className="relative">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-gold bg-walnut font-display text-2xl font-black text-gold-light shadow-[0_0_0_4px_rgba(201,162,39,0.2)]">
              {profile.username.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-display text-xs font-bold tracking-[0.25em] text-ink-soft uppercase">{title.name}</p>
              <h1 className="truncate font-display text-3xl font-bold text-ink">{profile.username}</h1>
              <p className="text-ink-soft italic">At court since {joined}</p>
            </div>
          </div>

          <div className="mt-6 flex items-end justify-between gap-4">
            <div>
              <p className="font-display text-[0.65rem] font-bold tracking-[0.2em] text-ink-soft uppercase">Elo Rating</p>
              <p className="font-display text-5xl font-black text-walnut tabular-nums">{profile.rating}</p>
            </div>
            <p className="text-right text-ink-soft">
              {next ? (
                <>
                  <span className="font-semibold text-ink tabular-nums">{next.pointsNeeded}</span> points to{" "}
                  <span className="font-semibold text-ink">{next.title.name}</span>
                </>
              ) : (
                <span className="font-semibold text-ink">The highest seat in the realm</span>
              )}
            </p>
          </div>
          <div
            className="mt-2 h-2.5 overflow-hidden rounded-full border border-walnut/30 bg-walnut/10"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            aria-label={next ? `Progress to ${next.title.name}` : "Highest title reached"}
          >
            <div className="h-full bg-gradient-to-r from-[#b8901f] to-gold-light" style={{ width: `${progress}%` }} />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Battles" value={profile.games_played} />
            <Stat label="Victories" value={profile.wins} />
            <Stat label="Defeats" value={profile.losses} />
            <Stat label="Truces" value={profile.draws} />
          </div>

          <p className="mt-4 text-ink-soft">
            {winRate === null ? (
              <>No rated battles yet. Your journey begins at {BASE_RATING}.</>
            ) : (
              <>
                You have won <span className="font-semibold text-ink">{winRate}%</span> of your battles.
              </>
            )}{" "}
            {provisionalLeft > 0
              ? `Your rating moves quickly (K=${kFactor(profile.games_played)}) for ${provisionalLeft} more rated game${provisionalLeft === 1 ? "" : "s"}.`
              : `Your rating is established (K=${kFactor(profile.games_played)}).`}
          </p>

          <Link
            href="/play/local"
            className="mt-6 inline-flex items-center gap-2 rounded-md border-2 border-gold bg-gradient-to-b from-walnut to-walnut-dark px-5 py-2.5 font-display text-sm font-bold tracking-wider text-gold-light shadow transition hover:brightness-110"
          >
            <Swords className="h-4 w-4" aria-hidden="true" /> To the Board
          </Link>
        </div>
      </section>

      {/* Title ladder */}
      <aside className="rounded-md border border-gold/25 bg-white/[0.03] p-5 lg:w-72" aria-label="Court titles">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold tracking-[0.2em] text-gold-light uppercase">
          <Crown className="h-4 w-4" aria-hidden="true" /> The Court
        </h2>
        <ol className="mt-3 flex flex-col-reverse gap-1">
          {COURT_TITLES.map((t) => {
            const current = t.name === title.name;
            return (
              <li
                key={t.name}
                className={`flex items-center justify-between rounded px-2.5 py-1.5 ${
                  current ? "border border-gold/60 bg-gold/15 text-gold-light" : "text-parchment/70"
                }`}
                aria-current={current ? "true" : undefined}
              >
                <span className="flex items-center gap-2 font-display text-sm font-semibold">
                  {current && <Shield className="h-3.5 w-3.5" aria-hidden="true" />}
                  {t.name}
                </span>
                <span className="text-sm tabular-nums">
                  {t.maxRating === null ? `${t.minRating}+` : `${t.minRating}–${t.maxRating}`}
                </span>
              </li>
            );
          })}
        </ol>
      </aside>
    </main>
  );
}
