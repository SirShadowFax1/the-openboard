"use client";

import Link from "next/link";
import { TitleCrest, CrownMark, ScalesMark } from "@/components/Heraldry";
import Dialog from "@/components/chess/Dialog";
import { scoreLine } from "@/lib/chess";
import { describeResult, payoutFor, winnerColor, type GameRow, type Payout, type PlayerInfo, type Side } from "@/lib/online";
import { getCourtTitle } from "@/lib/titles";
import { button, cx } from "@/lib/ui";

type OnlineResultModalProps = {
  row: GameRow;
  players: Record<Side, PlayerInfo | null>;
  mySide: Side | null;
  onClose: () => void;
};

function signed(delta: number): string {
  return delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : "±0";
}

function Seat({ payout, name, align, isYou }: { payout: Payout | null; name: string; align: "left" | "right"; isYou: boolean }) {
  return (
    <div className={cx("min-w-0", align === "right" ? "text-right" : "text-left")}>
      <p className="truncate text-[0.9375rem] font-medium text-bone">
        {name}
        {isYou && <span className="ml-1.5 text-xs font-normal text-smoke">you</span>}
      </p>
      {payout && (
        <p className="mt-1 text-sm tnum">
          <span className="text-ash">{payout.after}</span>{" "}
          <span className={payout.delta > 0 ? "text-sage" : payout.delta < 0 ? "text-claret-light" : "text-smoke"}>
            {signed(payout.delta)}
          </span>
        </p>
      )}
    </div>
  );
}

export default function OnlineResultModal({ row, players, mySide, onClose }: OnlineResultModalProps) {
  if (row.status === "aborted") {
    return (
      <Dialog labelledBy="result-title" onClose={onClose} className="text-center">
        <ScalesMark className="mx-auto h-11 w-11 text-brass" />
        <p className="eyebrow mt-6">Aborted</p>
        <h2 id="result-title" className="mt-3 font-serif text-[2.5rem] font-medium leading-[1.05] text-bone">
          The Battle Is Called Off
        </h2>
        <p className="mt-3 text-sm text-smoke">Struck from the record. No ratings change.</p>
        <div className="mt-8 grid gap-2 sm:grid-cols-2">
          <Link href="/play" className={button()}>
            Find another game
          </Link>
          <button type="button" onClick={onClose} className={button({ variant: "secondary" })}>
            Close
          </button>
        </div>
      </Dialog>
    );
  }

  const { label, title, subtitle } = describeResult(row);
  const winner = winnerColor(row);
  const Emblem = winner ? CrownMark : ScalesMark;
  const white = payoutFor(row, "white");
  const black = payoutFor(row, "black");
  const changes = (
    [
      ["white", white],
      ["black", black],
    ] as const
  ).filter(([, p]) => p?.titleChange);
  const outcomeForMe =
    mySide === null ? null : winner === null ? "A draw" : (winner === "w") === (mySide === "white") ? "Victory" : "Defeat";

  return (
    <Dialog labelledBy="result-title" onClose={onClose} className="max-w-[30rem] text-center">
      <Emblem className="mx-auto h-11 w-11 text-brass" />
      <p className="eyebrow mt-6">{outcomeForMe ? `${outcomeForMe} · ${label}` : label}</p>
      <h2 id="result-title" className="mt-3 font-serif text-[2.625rem] font-medium leading-[1.05] text-bone">
        {title}
      </h2>
      {subtitle && <p className="mt-2 font-serif text-xl italic text-ash">{subtitle}</p>}

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-5 border-y border-rule py-5">
        <Seat payout={white} name={players.white?.username ?? "White"} align="right" isYou={mySide === "white"} />
        <p className="font-serif text-[2rem] leading-none text-bone tnum">{scoreLine(winner)}</p>
        <Seat payout={black} name={players.black?.username ?? "Black"} align="left" isYou={mySide === "black"} />
      </div>

      {changes.length > 0 && (
        <ul className="mt-5 space-y-2">
          {changes.map(([side, payout]) => {
            const change = payout!.titleChange!;
            const name = players[side]?.username ?? (side === "white" ? "White" : "Black");
            return (
              <li key={side} className="flex items-center justify-center gap-2 text-sm">
                <TitleCrest title={getCourtTitle(payout!.after).name} className="h-4 w-4 text-brass" />
                <span className={change.promoted ? "text-bone" : "text-ash"}>
                  {change.promoted ? `${name} is raised to ${change.to}` : `${name} falls to ${change.to}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-8 grid gap-2 sm:grid-cols-2">
        <Link href="/play" className={button()}>
          Find another game
        </Link>
        <button type="button" onClick={onClose} className={button({ variant: "secondary" })}>
          Review the board
        </button>
      </div>
    </Dialog>
  );
}
