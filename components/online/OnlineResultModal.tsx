"use client";

import { CrownMark, ScalesMark, TitleCrest } from "@/components/Heraldry";
import Dialog from "@/components/chess/Dialog";
import NumberTicker from "@/components/ui/NumberTicker";
import { scoreLine } from "@/lib/chess";
import {
  describeResult,
  otherSide,
  payoutFor,
  timeControlLabel,
  winnerColor,
  type GameRow,
  type Payout,
  type PlayerInfo,
  type Side,
} from "@/lib/online";
import { getCourtTitle } from "@/lib/titles";
import { button, cx } from "@/lib/ui";
import PostGameActions from "./PostGameActions";

type OnlineResultModalProps = {
  row: GameRow;
  players: Record<Side, PlayerInfo | null>;
  mySide: Side | null;
  onClose: () => void;
};

function Seat({ payout, name, align, isYou }: { payout: Payout | null; name: string; align: "left" | "right"; isYou: boolean }) {
  return (
    <div className={cx("min-w-0", align === "right" ? "text-right" : "text-left")}>
      <p className="truncate text-[0.9375rem] font-semibold tracking-[-0.01em] text-fg">{name}</p>
      {isYou && <p className="label mt-0.5 text-signal">You</p>}
      {payout && (
        <p className="mt-1.5 font-mono text-sm">
          <span className="text-fg-2">{payout.after}</span>{" "}
          <NumberTicker
            value={payout.delta}
            from={0}
            signed
            className={payout.delta > 0 ? "text-win" : payout.delta < 0 ? "text-danger" : "text-fg-3"}
          />
        </p>
      )}
    </div>
  );
}

function ResultActions({ row, players, mySide, onClose }: OnlineResultModalProps) {
  return (
    <>
      <div className="mt-8 grid grid-cols-2 gap-2.5">
        <PostGameActions row={row} mySide={mySide} opponent={mySide ? players[otherSide(mySide)] : null} />
      </div>
      <button type="button" onClick={onClose} className={cx(button({ variant: "ghost", size: "sm" }), "mt-3")}>
        View the board
      </button>
    </>
  );
}

export default function OnlineResultModal(props: OnlineResultModalProps) {
  const { row, players, mySide, onClose } = props;

  if (row.status === "aborted") {
    return (
      <Dialog labelledBy="result-title" onClose={onClose} className="text-center">
        <ScalesMark className="mx-auto h-11 w-11 text-fg-3" />
        <p className="label mt-5 text-fg-3">Unrated · {timeControlLabel(row.time_control)}</p>
        <h2 id="result-title" className="mt-3 text-[2.25rem] font-semibold leading-[1.02] tracking-[-0.035em] text-fg">
          Game aborted
        </h2>
        <p className="mt-3 text-sm text-fg-2">Aborted before both players moved. Ratings are unchanged.</p>
        <ResultActions {...props} />
      </Dialog>
    );
  }

  const { title: result, subtitle } = describeResult(row);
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
  // Players read the result from their own side; spectators by colour.
  const title =
    mySide === null ? result : winner === null ? "Draw" : (winner === "w") === (mySide === "white") ? "You won" : "You lost";

  return (
    <Dialog labelledBy="result-title" onClose={onClose} className="max-w-[30rem] text-center" beam>
      <Emblem className="mx-auto h-11 w-11 text-signal" />
      <p className="label mt-5 text-fg-3">Rated · {timeControlLabel(row.time_control)}</p>
      <h2 id="result-title" className="mt-3 text-[2.25rem] font-semibold leading-[1.02] tracking-[-0.035em] text-balance text-fg">
        {title}
      </h2>
      {subtitle && <p className="mt-2 text-fg-2">{subtitle}</p>}

      <div className="mt-7 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-5 rounded-2xl border border-line bg-night/60 px-5 py-5">
        <Seat payout={white} name={players.white?.username ?? "White"} align="right" isYou={mySide === "white"} />
        <p className="font-mono text-[2rem] font-semibold leading-none tracking-[-0.04em] text-fg">{scoreLine(winner)}</p>
        <Seat payout={black} name={players.black?.username ?? "Black"} align="left" isYou={mySide === "black"} />
      </div>

      {changes.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {changes.map(([side, payout]) => {
            const change = payout!.titleChange!;
            const name = players[side]?.username ?? (side === "white" ? "White" : "Black");
            return (
              <li key={side} className="flex items-center justify-center gap-2 text-sm">
                <TitleCrest
                  title={getCourtTitle(payout!.after).name}
                  className={cx("h-4 w-4", change.promoted ? "text-win" : "text-fg-3")}
                />
                <span className={change.promoted ? "text-fg" : "text-fg-2"}>
                  {change.promoted ? `${name} promoted to ${change.to}` : `${name} drops to ${change.to}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <ResultActions {...props} />
    </Dialog>
  );
}
