/**
 * What counts as using the app on a day. Each kind is one bit of
 * activity_days.kinds; a day's shade is how many different kinds it has.
 */

export const ACTIVITY_KINDS = [
  { bit: 1, key: "journal", label: "Wrote in the journal" },
  { bit: 2, key: "planner", label: "Used the planner" },
  { bit: 4, key: "rating", label: "Rated the day" },
  { bit: 8, key: "time", label: "Logged time" },
  { bit: 16, key: "reflection", label: "Wrote a reflection" },
  { bit: 32, key: "expense", label: "Logged spending" },
  { bit: 64, key: "tracker", label: "Updated a tracker" },
  { bit: 128, key: "board", label: "Edited a board" },
] as const;

export type ActivityDay = { date: string; kinds: number };

/** API path prefixes, most specific first, and the kind a write to them is. */
const PATH_KINDS: [string, number][] = [
  ["/api/planner/ratings", 4],
  ["/api/planner/time", 8],
  ["/api/planner", 2],
  ["/api/journal", 1],
  ["/api/templates", 1],
  ["/api/reflections", 16],
  ["/api/expenses", 32],
  ["/api/trackers", 64],
  ["/api/drawings", 128],
];

/** The activity bit for a write to this API path, or 0 if it doesn't count. */
export function kindForPath(pathname: string): number {
  return PATH_KINDS.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? 0;
}

export function kindsOf(mask: number) {
  return ACTIVITY_KINDS.filter((k) => mask & k.bit);
}

/**
 * 0 for no activity, then 1-4 by how many different things were done (four
 * or more is the top step). Drawn from the second heat step up, so a quiet
 * day still stands out from an empty one.
 */
export function activityLevel(mask: number): 0 | 1 | 2 | 3 | 4 {
  return Math.min(kindsOf(mask).length, 4) as 0 | 1 | 2 | 3 | 4;
}

/** Header the browser sends with every write: its own date. */
export const LOCAL_DATE_HEADER = "x-local-date";
