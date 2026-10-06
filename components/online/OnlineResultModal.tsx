"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Crown, Scale, ScrollText, Swords } from "lucide-react";
import RoyalModal from "@/components/chess/RoyalModal";
import { describeResult, payoutFor, type GameRow, type Payout, type PlayerInfo, type Side } from "@/lib/online";

type OnlineResultModalProps = {
  row: GameRow;
  players: Record<Side, PlayerInfo | null>;
  mySide: Side | null;
  onClose: () => void;
};

function PayoutRow({ payout, name, isYou }: { payout: Payout; name: string; isYou: boolean }) {
  const up = payout.delta > 0;
  const down = payout.delta < 0;
  return (
    <li className={`rounded-md border px-3 py-2 text-left ${isYou ? "border-gold bg-gold/15" : "border-walnut/25 bg-walnut/5"}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="truncate font-display font-bold text-ink">
          {name}
          {isYou && <span className="ml-1 text-xs font-normal text-ink-soft">(you)</span>}
        </span>
        <span
          className={`inline-flex items-center gap-1 font-display text-lg font-black tabular-nums ${
            up ? "text-[#4d6b1f]" : down ? "text-blood" : "text-ink-soft"
          }`}
        >
          {up && <ArrowUp className="h-4 w-4" aria-hidden="true" />}
          {down && <ArrowDown className="h-4 w-4" aria-hidden="true" />}
          {up ? "+" : ""}
          {payout.delta} Elo
        </span>
      </div>
      <p className="text-sm text-ink-soft tabular-nums">
        {payout.before} → <span className="font-semibold text-ink">{payout.after}</span>
      </p>
      {payout.titleChange && (
        <p
          className={`mt-1 inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-display text-xs font-bold tracking-wider uppercase ${
            payout.titleChange.promoted ? "bg-gold/40 text-ink" : "bg-blood/15 text-blood"
          }`}
        >
          {payout.titleChange.promoted ? <Crown className="h-3.5 w-3.5" aria-hidden="true" /> : null}
          {payout.titleChange.promoted
            ? `Raised to ${payout.titleChange.to}`
            : `Cast down from ${payout.titleChange.from} to ${payout.titleChange.to}`}
        </p>
      )}
    </li>
  );
}

export default function OnlineResultModal({ row, players, mySide, onClose }: OnlineResultModalProps) {
  if (row.status === "aborted") {
    return (
      <RoyalModal labelledBy="result-title" onClose={onClose}>
        <ScrollText className="mx-auto h-10 w-10 text-walnut" strokeWidth={1.5} aria-hidden="true" />
        <h2 id="result-title" className="mt-2 font-display text-3xl font-bold text-ink">
          The Battle Is Called Off
        </h2>
        <p className="mt-2 text-lg text-ink-soft italic">The herald strikes it from the record. No ratings change.</p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/play"
            className="inline-flex items-center gap-2 rounded-md border border-gold bg-walnut px-4 py-2 font-display text-sm font-semibold text-parchment-light shadow hover:bg-walnut-dark"
          >
            <Swords className="h-4 w-4" aria-hidden="true" /> Return to the Lists
          </Link>
        </div>
      </RoyalModal>
    );
  }

  const { title, subtitle } = describeResult(row);
  const won = mySide !== null && row.result === mySide;
  const lost = mySide !== null && row.result !== "draw" && row.result !== mySide;
  const Emblem = row.result === "draw" ? Scale : Crown;
  const white = payoutFor(row, "white");
  const black = payoutFor(row, "black");

  return (
    <RoyalModal labelledBy="result-title" onClose={onClose}>
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-gold bg-walnut shadow-[0_0_0_4px_rgba(201,162,39,0.25),0_6px_16px_rgba(0,0,0,0.4)]">
        <Emblem className="h-8 w-8 text-gold-light" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <p className="mt-4 font-display text-xs tracking-[0.3em] text-ink-soft uppercase">
        {won ? "Victory" : lost ? "Defeat" : mySide ? "A Truce" : "The Herald Proclaims"}
      </p>
      <h2 id="result-title" className="mt-1 font-display text-3xl font-bold text-ink">
        {title}
      </h2>
      {subtitle && <p className="mt-1 font-display text-base font-semibold text-blood">{subtitle}</p>}
      <div className="mx-auto my-4 h-px w-2/3 bg-gradient-to-r from-transparent via-walnut/50 to-transparent" />

      <p className="font-display text-[0.7rem] font-bold tracking-[0.25em] text-ink-soft uppercase">The Royal Payout</p>
      <ul className="mt-2 flex flex-col gap-2">
        {white && <PayoutRow payout={white} name={players.white?.username ?? "White"} isYou={mySide === "white"} />}
        {black && <PayoutRow payout={black} name={players.black?.username ?? "Black"} isYou={mySide === "black"} />}
      </ul>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Link
          href="/play"
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-gold bg-walnut px-4 py-2 font-display text-sm font-semibold text-parchment-light shadow transition hover:bg-walnut-dark"
        >
          <Swords className="h-4 w-4" aria-hidden="true" /> Seek Another Duel
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-walnut/50 px-4 py-2 font-display text-sm font-semibold text-ink transition hover:bg-walnut/10"
        >
          <ScrollText className="h-4 w-4" aria-hidden="true" /> Survey the Field
        </button>
      </div>
    </RoyalModal>
  );
}
