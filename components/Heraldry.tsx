import type { CourtTitleName } from "@/lib/titles";

/*
 * Heraldic marks, drawn in a 24-unit grid. Each court title bears a classic ordinary,
 * rising in complexity with rank; the two highest are crowned. The club's own arms are
 * "quarterly", which is both a heraldic division and a chessboard.
 */

const SHIELD = "M4.75 3.25H19.25V10.75C19.25 15.9 16.05 19.5 12 21C7.95 19.5 4.75 15.9 4.75 10.75Z";
const CROWNED_SHIELD = "M6.5 9H17.5V13.75C17.5 17.55 15.1 20.2 12 21.4C8.9 20.2 6.5 17.55 6.5 13.75Z";

const PALE = "M10.15 0H13.85V24H10.15Z";
const BEND = "M2 4.4L4.4 2L22 19.6L19.6 22Z";
const CHEVRON = "M1 19L12 8L23 19V23.6L12 12.6L1 23.6Z";
const CROSS = "M10.15 0H13.85V24H10.15Z M0 9.15H24V12.85H0Z";
const SALTIRE = "M2 4.4L4.4 2L22 19.6L19.6 22Z M19.6 2L22 4.4L4.4 22L2 19.6Z";
const FESS = "M0 12.6H24V16.2H0Z";
const QUARTERLY_LOW = "M0 0H12V14.6H0Z M12 14.6H24V24H12Z";

const CORONET = "M6.9 7.6H17.1L17.6 4.6L15.2 6L12 3.4L8.8 6L6.4 4.6Z";
const CROWN = "M6.6 7.6H17.4L18.6 2.8L15.4 4.9L12 1.6L8.6 4.9L5.4 2.8Z";

const ARMS: Record<CourtTitleName, { charge?: string; crowned?: "coronet" | "crown" }> = {
  Peasant: {},
  Townsguard: { charge: PALE },
  Page: { charge: BEND },
  Squire: { charge: CHEVRON },
  Knight: { charge: CROSS },
  Baron: { charge: SALTIRE },
  Duke: { charge: FESS, crowned: "coronet" },
  "Grand Monarch": { charge: QUARTERLY_LOW, crowned: "crown" },
};

/** Clip paths shared by every shield on the page. Render once, in the root layout. */
export function HeraldryDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="ob-shield" clipPathUnits="userSpaceOnUse">
          <path d={SHIELD} />
        </clipPath>
        <clipPath id="ob-shield-crowned" clipPathUnits="userSpaceOnUse">
          <path d={CROWNED_SHIELD} />
        </clipPath>
      </defs>
    </svg>
  );
}

function Shield({
  path,
  clip,
  charge,
  className,
  label,
  children,
}: {
  path: string;
  clip: string;
  charge?: string;
  className: string;
  label?: string;
  children?: React.ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={path} fill="currentColor" fillOpacity={0.08} />
      {charge && (
        <g clipPath={`url(#${clip})`}>
          <path d={charge} fill="currentColor" fillOpacity={0.9} />
        </g>
      )}
      <path d={path} stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" />
      {children}
    </svg>
  );
}

/** The arms of a court title. */
export function TitleCrest({ title, className = "h-4 w-4" }: { title: CourtTitleName; className?: string }) {
  const arms = ARMS[title];
  return (
    <Shield
      path={arms.crowned ? CROWNED_SHIELD : SHIELD}
      clip={arms.crowned ? "ob-shield-crowned" : "ob-shield"}
      charge={arms.charge}
      className={className}
    >
      {arms.crowned === "coronet" && <path d={CORONET} fill="currentColor" />}
      {arms.crowned === "crown" && (
        <>
          <path d={CROWN} fill="currentColor" />
          <circle cx={5.4} cy={2.8} r={0.75} fill="currentColor" />
          <circle cx={12} cy={1.6} r={0.75} fill="currentColor" />
          <circle cx={18.6} cy={2.8} r={0.75} fill="currentColor" />
        </>
      )}
    </Shield>
  );
}


/**
 * The brand mark: a 2×2 board. The diagonal pair is solid, one square is gold, and one is left
 * open, the square where your move goes.
 */
export function BrandMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x={1.5} y={1.5} width={9.75} height={9.75} rx={2.4} fill="currentColor" />
      <rect x={12.75} y={12.75} width={9.75} height={9.75} rx={2.4} fill="currentColor" />
      <rect x={12.75} y={1.5} width={9.75} height={9.75} rx={2.4} fill="var(--color-signal)" />
      <rect x={2.25} y={13.5} width={8.25} height={8.25} rx={1.9} stroke="currentColor" strokeWidth={1.5} />
    </svg>
  );
}

/** A crown in line, for a decisive result. */
export function CrownMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M10 33L7 15.5L16.5 22.5L24 10L31.5 22.5L41 15.5L38 33Z" stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round" />
      <path d="M10 33H38V37.5H10Z" stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round" />
      <circle cx={7} cy={15.5} r={1.6} fill="currentColor" />
      <circle cx={24} cy={10} r={1.6} fill="currentColor" />
      <circle cx={41} cy={15.5} r={1.6} fill="currentColor" />
      <circle cx={24} cy={35.25} r={1} fill="currentColor" />
    </svg>
  );
}

/** A balance in line, for a drawn result. */
export function ScalesMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <g stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 11V38M17 38H31M10 16H38" />
        <path d="M10 16L5.5 27.5M10 16L14.5 27.5M38 16L33.5 27.5M38 16L42.5 27.5" />
        <path d="M5 27.5H15C15 30.3 12.8 32 10 32C7.2 32 5 30.3 5 27.5Z" />
        <path d="M33 27.5H43C43 30.3 40.8 32 38 32C35.2 32 33 30.3 33 27.5Z" />
      </g>
      <circle cx={24} cy={10} r={1.4} fill="currentColor" />
    </svg>
  );
}
