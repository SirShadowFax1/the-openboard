/**
 * Court titles derived from a player's current rating (see CLAUDE.md "Court Titles").
 * Mirrored by the court_title() SQL function in supabase/schema.sql.
 */

export type CourtTitleName =
  | "Peasant"
  | "Townsguard"
  | "Page"
  | "Squire"
  | "Knight"
  | "Baron"
  | "Duke"
  | "Grand Monarch";

export type CourtTitle = {
  name: CourtTitleName;
  /** Inclusive lower bound. */
  minRating: number;
  /** Inclusive upper bound, or null for the top title. */
  maxRating: number | null;
};

/** Ordered lowest to highest. */
export const COURT_TITLES: readonly CourtTitle[] = [
  { name: "Peasant", minRating: 100, maxRating: 399 },
  { name: "Townsguard", minRating: 400, maxRating: 599 },
  { name: "Page", minRating: 600, maxRating: 799 },
  { name: "Squire", minRating: 800, maxRating: 999 },
  { name: "Knight", minRating: 1000, maxRating: 1299 },
  { name: "Baron", minRating: 1300, maxRating: 1599 },
  { name: "Duke", minRating: 1600, maxRating: 1899 },
  { name: "Grand Monarch", minRating: 1900, maxRating: null },
];

/** Title for a rating. Ratings below the floor (shouldn't happen) resolve to Peasant. */
export function getCourtTitle(rating: number): CourtTitle {
  for (let i = COURT_TITLES.length - 1; i >= 0; i--) {
    if (rating >= COURT_TITLES[i].minRating) return COURT_TITLES[i];
  }
  return COURT_TITLES[0];
}

/** The next title up and how many points remain, or null at Grand Monarch. */
export function nextCourtTitle(rating: number): { title: CourtTitle; pointsNeeded: number } | null {
  const index = COURT_TITLES.indexOf(getCourtTitle(rating));
  const next = COURT_TITLES[index + 1];
  return next ? { title: next, pointsNeeded: next.minRating - rating } : null;
}
