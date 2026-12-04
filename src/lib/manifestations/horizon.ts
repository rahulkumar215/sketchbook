import { addDays, mondayOf, toIso, toUtcDate } from "@/lib/journal/period";

/** The timeframes offered when adding a manifestation. */
export const HORIZONS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "year", label: "This year" },
  { key: "next-year", label: "Next year" },
  { key: "5-years", label: "In 5 years" },
  { key: "custom", label: "Pick a date" },
  { key: "someday", label: "Someday" },
] as const;

export type Horizon = (typeof HORIZONS)[number]["key"];
export const HORIZON_KEYS = HORIZONS.map((h) => h.key) as [
  Horizon,
  ...Horizon[],
];

export const MANIFESTATION_STATUSES = [
  "active",
  "achieved",
  "released",
] as const;
export type ManifestationStatus = (typeof MANIFESTATION_STATUSES)[number];

const endOfYear = (year: number) => `${year}-12-31`;
const endOfMonth = (iso: string) => {
  const [y, m] = iso.split("-").map(Number);
  return toIso(new Date(Date.UTC(y, m, 0)));
};

/**
 * The day a timeframe ends, counted from `today`: "This year" picked in
 * 2026 is 31 Dec 2026, and stays that when 2027 comes. Null for "someday";
 * `custom` is the date picked.
 */
export function resolveHorizon(
  horizon: Horizon,
  today: string,
  custom: string | null = null,
): string | null {
  const year = Number(today.slice(0, 4));
  switch (horizon) {
    case "today":
      return today;
    case "week":
      return addDays(mondayOf(today), 6);
    case "month":
      return endOfMonth(today);
    case "year":
      return endOfYear(year);
    case "next-year":
      return endOfYear(year + 1);
    case "5-years":
      return endOfYear(year + 5);
    case "custom":
      return custom;
    case "someday":
      return null;
  }
}

/** Where an active manifestation sits on the board, nearest first. */
export const GROUPS = [
  { key: "passed", label: "Date passed" },
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "year", label: "This year" },
  { key: "next-year", label: "Next year" },
  { key: "later", label: "Later" },
  { key: "someday", label: "Someday" },
] as const;

export type Group = (typeof GROUPS)[number]["key"];

/**
 * Grouped by how far off the date is now, not by what was picked: a "Next
 * year" goal moves to "This year" on 1 January by itself.
 */
export function groupFor(targetDate: string | null, today: string): Group {
  if (!targetDate) return "someday";
  if (targetDate < today) return "passed";
  if (targetDate === today) return "today";
  const order: Exclude<Group, "passed" | "today" | "someday" | "later">[] = [
    "week",
    "month",
    "year",
    "next-year",
  ];
  for (const key of order) {
    if (targetDate <= (resolveHorizon(key, today) as string)) return key;
  }
  return "later";
}

const daysBetween = (from: string, to: string) =>
  Math.round(
    (toUtcDate(to).getTime() - toUtcDate(from).getTime()) / 86_400_000,
  );

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** "Today", "5 days left", "3 months left", "Passed 2 days ago". */
export function timeLeft(targetDate: string, today: string): string {
  const days = daysBetween(today, targetDate);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 0) {
    const ago = -days;
    return ago === 1 ? "Passed yesterday" : `Passed ${plural(ago, "day")} ago`;
  }
  if (days <= 13) return `${plural(days, "day")} left`;
  if (days <= 60) return `${plural(Math.round(days / 7), "week")} left`;
  if (days < 730) return `${plural(Math.round(days / 30.44), "month")} left`;
  return `${plural(Math.round(days / 365.25), "year")} left`;
}

/** "31 Dec 2026". */
export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcDate(iso));
