import { OPENINGS } from "@/lib/famous-games";

/** An endless strip of openings and their main lines. Pauses on hover. */
export default function OpeningsMarquee() {
  const items = [...OPENINGS, ...OPENINGS];
  return (
    <div
      className="group relative overflow-hidden border-y border-line bg-panel py-4 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]"
      aria-label="Openings"
    >
      <ul className="flex w-max animate-marquee items-center group-hover:[animation-play-state:paused]">
        {items.map(([name, line], i) => (
          <li key={i} className="flex items-center gap-3 px-6" aria-hidden={i >= OPENINGS.length}>
            <span className="h-1.5 w-1.5 rotate-45 bg-signal" aria-hidden="true" />
            <span className="whitespace-nowrap text-sm font-semibold tracking-[-0.01em] text-fg">{name}</span>
            <span className="whitespace-nowrap font-mono text-xs text-fg-3">{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
