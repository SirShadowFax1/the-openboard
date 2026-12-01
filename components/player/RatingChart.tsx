"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatDelta, niceRange, type RatingPoint } from "@/lib/player";
import { cx } from "@/lib/ui";

const HEIGHT = 240;
const PAD = { top: 16, right: 16, bottom: 28, left: 44 };

const OUTCOME_LABEL = { win: "Won", loss: "Lost", draw: "Drew" } as const;

function shortDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "Joined";
}

/** Rating after every finished game: a hand-built SVG line and area with a hover and keyboard tooltip. */
export default function RatingChart({ points }: { points: RatingPoint[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [lo, hi] = niceRange(points.map((p) => p.rating));
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (r: number) => PAD.top + (1 - (r - lo) / (hi - lo)) * innerH;

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(p.rating).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${PAD.top + innerH} L${x(0).toFixed(1)} ${PAD.top + innerH} Z`;
  const ticks = [lo, (lo + hi) / 2, hi];

  const pickNearest = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setActive(best);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const last = points.length - 1;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const dir = e.key === "ArrowRight" ? 1 : -1;
      setActive((a) => Math.min(last, Math.max(0, (a ?? (dir === 1 ? -1 : last + 1)) + dir)));
    } else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(last);
    else if (e.key === "Escape") setActive(null);
  };

  const tip = active !== null ? points[active] : null;
  const tipLeft = active !== null ? Math.min(Math.max(x(active), 90), Math.max(90, width - 90)) : 0;

  return (
    <div ref={wrap} className="relative" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          tabIndex={0}
          aria-label={`Rating history: ${points[0].rating} to ${points[points.length - 1].rating} over ${points.length - 1} games. Use the arrow keys to read each game.`}
          className="block touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-signal"
          onPointerMove={pickNearest}
          onPointerDown={pickNearest}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
        >
          <defs>
            <linearGradient id="rating-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-signal)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--color-signal)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-fg-3 font-mono text-[10px]">
                {Math.round(t)}
              </text>
            </g>
          ))}
          <path d={area} fill="url(#rating-area)" />
          <path d={line} fill="none" stroke="var(--color-signal)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {points.length <= 40 &&
            points.map((p, i) => (
              <circle key={i} cx={x(i)} cy={y(p.rating)} r="2.5" fill="var(--color-panel)" stroke="var(--color-signal)" strokeWidth="1.5" />
            ))}
          <text x={PAD.left} y={HEIGHT - 8} className="fill-fg-3 font-mono text-[10px]">
            {shortDate(points.length > 1 ? points[1].at : null)}
          </text>
          <text x={width - PAD.right} y={HEIGHT - 8} textAnchor="end" className="fill-fg-3 font-mono text-[10px]">
            {points.length > 1 ? shortDate(points[points.length - 1].at) : ""}
          </text>
          {active !== null && (
            <g>
              <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--color-line-strong)" />
              <circle cx={x(active)} cy={y(points[active].rating)} r="5" fill="var(--color-signal)" stroke="var(--color-panel)" strokeWidth="2" />
            </g>
          )}
        </svg>
      )}
      {tip && active !== null && (
        <div
          className="pointer-events-none absolute top-1 z-10 w-44 -translate-x-1/2 rounded-xl border border-line-strong bg-raised px-3 py-2 shadow-lg"
          style={{ left: tipLeft }}
          role="status"
        >
          <p className="font-mono text-lg font-semibold leading-none tracking-[-0.03em] text-fg">
            {tip.rating}
            {tip.delta !== null && (
              <span className={cx("ml-2 text-xs", tip.delta > 0 ? "text-win" : tip.delta < 0 ? "text-danger" : "text-fg-3")}>
                {formatDelta(tip.delta)}
              </span>
            )}
          </p>
          <p className="mt-1.5 truncate text-xs text-fg-2">
            {tip.opponent && tip.outcome ? `${OUTCOME_LABEL[tip.outcome]} vs ${tip.opponent}` : "Starting rating"}
          </p>
          <p className="label mt-0.5 text-fg-3">{shortDate(tip.at)}</p>
        </div>
      )}
    </div>
  );
}
