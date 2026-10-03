"use client";

import { useEffect, useRef, useState } from "react";
import type { Color, PieceSymbol } from "chess.js";
import { Check, Copy, RotateCcw, Swords, Undo2, Volume2, VolumeX } from "lucide-react";
import { COLOR_NAME, pieceGlyph } from "@/lib/chess";

type ChroniclePanelProps = {
  turn: Color;
  inCheck: boolean;
  isOver: boolean;
  sanHistory: string[];
  captured: Record<Color, PieceSymbol[]>;
  balance: number;
  pgn: string;
  muted: boolean;
  onToggleMute: () => void;
  onUndo: () => void;
  onReset: () => void;
};

const WHITE_GLYPH = "text-parchment-light [text-shadow:0_0_1px_#2b1d12,0_0_1px_#2b1d12,0_1px_1px_#2b1d12]";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 font-display text-[0.7rem] font-bold tracking-[0.25em] text-ink-soft uppercase">
      <span className="h-px flex-1 bg-walnut/30" />
      {children}
      <span className="h-px flex-1 bg-walnut/30" />
    </h3>
  );
}

function Graveyard({ color, pieces, advantage }: { color: Color; pieces: PieceSymbol[]; advantage: number }) {
  return (
    <div className="flex min-h-9 items-center gap-2">
      <span className="w-16 shrink-0 font-display text-xs font-semibold text-ink-soft">{COLOR_NAME[color]}</span>
      <div
        className={`flex flex-1 flex-wrap text-2xl leading-none ${color === "w" ? WHITE_GLYPH : "text-ink"}`}
        aria-label={pieces.length ? `${COLOR_NAME[color]} has lost: ${pieces.join(", ")}` : `${COLOR_NAME[color]} has lost nothing`}
      >
        {pieces.length === 0 ? (
          <span className="text-base text-ink-soft/70 italic [text-shadow:none]">None have fallen</span>
        ) : (
          pieces.map((p, i) => (
            <span key={i} className="-mr-1" aria-hidden="true">
              {pieceGlyph(p)}
            </span>
          ))
        )}
      </div>
      {advantage > 0 && (
        <span className="rounded bg-walnut/15 px-1.5 py-0.5 font-display text-xs font-bold text-walnut">+{advantage}</span>
      )}
    </div>
  );
}

export default function ChroniclePanel({
  turn,
  inCheck,
  isOver,
  sanHistory,
  captured,
  balance,
  pgn,
  muted,
  onToggleMute,
  onUndo,
  onReset,
}: ChroniclePanelProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [sanHistory.length]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);

  async function copyPgn() {
    try {
      await navigator.clipboard.writeText(pgn);
      setCopied(true);
    } catch {
      // Clipboard can be unavailable (insecure context or denied permission); fail quietly.
    }
  }

  const rows: Array<[number, string, string | undefined]> = [];
  for (let i = 0; i < sanHistory.length; i += 2) rows.push([i / 2 + 1, sanHistory[i], sanHistory[i + 1]]);
  const lastIndex = sanHistory.length - 1;

  return (
    <aside className="flex h-full min-h-0 flex-col" aria-label="Game chronicle">
      <div className="scroll-rod mx-[-6px]" />
      <div className="parchment flex min-h-0 flex-1 flex-col gap-4 px-5 py-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-ink">The Chronicle</h2>
          <button
            type="button"
            onClick={onToggleMute}
            className="rounded-md p-1.5 text-ink-soft transition hover:bg-walnut/10 hover:text-ink"
            aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            title={muted ? "Unmute sounds" : "Mute sounds"}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </div>

        {/* Turn indicator */}
        <div className="flex items-center gap-3 rounded-md border border-walnut/30 bg-walnut/10 px-3 py-2.5" aria-live="polite">
          <span
            className={`h-8 w-8 shrink-0 rounded-full border-2 border-gold shadow-inner ${
              turn === "w" ? "bg-parchment-light" : "bg-ink"
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg leading-tight font-bold text-ink">
              {isOver ? "The Battle Is Ended" : `${COLOR_NAME[turn]}'s Turn`}
            </p>
            <p className="text-sm text-ink-soft italic">
              {isOver
                ? "Undo or reset to fight again"
                : turn === "w"
                  ? "The pale host advances"
                  : "The dark host advances"}
            </p>
          </div>
          {inCheck && !isOver && (
            <span className="inline-flex items-center gap-1 rounded bg-blood px-2 py-1 font-display text-xs font-bold tracking-wider text-parchment-light uppercase shadow">
              <Swords className="h-3.5 w-3.5" aria-hidden="true" /> Check
            </span>
          )}
        </div>

        {/* Graveyard */}
        <section className="flex flex-col gap-1.5">
          <SectionTitle>The Fallen</SectionTitle>
          <Graveyard color="w" pieces={captured.w} advantage={Math.max(0, -balance)} />
          <Graveyard color="b" pieces={captured.b} advantage={Math.max(0, balance)} />
        </section>

        {/* Move log */}
        <section className="flex min-h-40 flex-1 flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <SectionTitle>Annals of Battle</SectionTitle>
            </div>
            <button
              type="button"
              onClick={copyPgn}
              disabled={sanHistory.length === 0}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-ink-soft transition hover:bg-walnut/10 hover:text-ink disabled:opacity-40"
              title="Copy PGN"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "PGN"}
            </button>
          </div>
          <div
            ref={logRef}
            className="min-h-0 flex-1 overflow-y-auto rounded border border-walnut/25 bg-[#f6ecd4]/60 font-serif text-[1.05rem]"
          >
            {rows.length === 0 ? (
              <p className="px-3 py-4 text-center text-ink-soft/80 italic">No deeds yet recorded. White moves first.</p>
            ) : (
              <ol className="divide-y divide-walnut/10">
                {rows.map(([num, white, black]) => (
                  <li key={num} className="grid grid-cols-[2.5rem_1fr_1fr] px-2 py-0.5 even:bg-walnut/5">
                    <span className="text-ink-soft/70 tabular-nums">{num}.</span>
                    <span className={`rounded px-1 ${(num - 1) * 2 === lastIndex ? "bg-gold/35 font-semibold" : ""}`}>
                      {white}
                    </span>
                    <span className={`rounded px-1 ${(num - 1) * 2 + 1 === lastIndex ? "bg-gold/35 font-semibold" : ""}`}>
                      {black ?? ""}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onUndo}
            disabled={sanHistory.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-walnut/50 bg-parchment/40 px-3 py-2 font-display text-sm font-semibold text-ink transition hover:bg-parchment/70 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo Move
          </button>
          <button
            type="button"
            onClick={onReset}
            disabled={sanHistory.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-gold bg-walnut px-3 py-2 font-display text-sm font-semibold text-parchment-light shadow transition hover:bg-walnut-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset Board
          </button>
        </div>
      </div>
      <div className="scroll-rod mx-[-6px]" />
    </aside>
  );
}
