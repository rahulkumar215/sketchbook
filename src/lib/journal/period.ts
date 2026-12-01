/**
 * Journal periods: a day ("2026-12-01"), an ISO week that starts on Monday
 * ("2026-W49"), or a month ("2026-12"). Dates are plain "YYYY-MM-DD" strings
 * so nothing shifts with time zones; arithmetic runs on UTC midnight.
 * "Today" always comes from the device's clock, never the server's.
 */

export type JournalKind = "day" | "week" | "month";

export type Period = {
  kind: JournalKind;
  /** The URL key: "2026-12-01", "2026-W49" or "2026-12". */
  key: string;
  /** First day: the day itself, the Monday, or the 1st. */
  start: string;
  /** Last day, inclusive. */
  end: string;
};

/** Friendly URLs that resolve against the device's date. */
export const PERIOD_ALIASES = {
  today: "day",
  "this-week": "week",
  "this-month": "month",
} as const satisfies Record<string, JournalKind>;
export type PeriodAlias = keyof typeof PERIOD_ALIASES;

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEK_RE = /^(\d{4})-W(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;
const MIN_YEAR = 1900;
const MAX_YEAR = 2999;

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

export function toUtcDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const date = toUtcDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
}

/** 1 = Monday ... 7 = Sunday. */
export function weekday(iso: string): number {
  return toUtcDate(iso).getUTCDay() || 7;
}

export function mondayOf(iso: string): string {
  return addDays(iso, 1 - weekday(iso));
}

/** ISO week number: the week belongs to the year its Thursday falls in. */
export function isoWeek(iso: string): { year: number; week: number } {
  const thursday = toUtcDate(addDays(mondayOf(iso), 3));
  const year = thursday.getUTCFullYear();
  const dayOfYear =
    (thursday.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1;
  return { year, week: Math.floor((dayOfYear - 1) / 7) + 1 };
}

function weeksInYear(year: number): number {
  // 28 December is always in the last ISO week of its year.
  return isoWeek(`${year}-12-28`).week;
}

function weekStart(year: number, week: number): string {
  // 4 January is always in week 1.
  return addDays(mondayOf(`${year}-01-04`), (week - 1) * 7);
}

export function dayKey(iso: string): string {
  return iso;
}

export function weekKey(iso: string): string {
  const { year, week } = isoWeek(iso);
  return `${year}-W${pad(week)}`;
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

function lastDayOfMonth(year: number, month: number): string {
  return toIso(new Date(Date.UTC(year, month, 0)));
}

/** Parses a URL key into a period, or null when it isn't a real date. */
export function parsePeriod(key: string): Period | null {
  let match = DAY_RE.exec(key);
  if (match) {
    const year = Number(match[1]);
    if (year < MIN_YEAR || year > MAX_YEAR) return null;
    if (Number.isNaN(toUtcDate(key).getTime())) return null;
    // Rejects dates like 2026-02-30 that Date would roll over.
    if (toIso(toUtcDate(key)) !== key) return null;
    return { kind: "day", key, start: key, end: key };
  }
  match = WEEK_RE.exec(key);
  if (match) {
    const year = Number(match[1]);
    const week = Number(match[2]);
    if (year < MIN_YEAR || year > MAX_YEAR) return null;
    if (week < 1 || week > weeksInYear(year)) return null;
    const start = weekStart(year, week);
    return { kind: "week", key, start, end: addDays(start, 6) };
  }
  match = MONTH_RE.exec(key);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (year < MIN_YEAR || year > MAX_YEAR) return null;
    if (month < 1 || month > 12) return null;
    return {
      kind: "month",
      key,
      start: `${key}-01`,
      end: lastDayOfMonth(year, month),
    };
  }
  return null;
}

export function isAlias(key: string): key is PeriodAlias {
  return Object.hasOwn(PERIOD_ALIASES, key);
}

/** The device's local date, as "YYYY-MM-DD". Browser only. */
export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function keyFor(kind: JournalKind, iso: string): string {
  if (kind === "day") return dayKey(iso);
  if (kind === "week") return weekKey(iso);
  return monthKey(iso);
}

export function resolveAlias(alias: PeriodAlias, today = todayIso()): string {
  return keyFor(PERIOD_ALIASES[alias], today);
}

/** The period before (-1) or after (+1). */
export function shiftPeriod(period: Period, direction: -1 | 1): string {
  if (period.kind === "day") return addDays(period.start, direction);
  if (period.kind === "week") {
    return weekKey(addDays(period.start, 7 * direction));
  }
  const [year, month] = period.key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + direction, 1));
  return monthKey(toIso(date));
}

/** Month › Week › Day: the larger periods this one sits inside. */
export function parentKeys(period: Period): { month?: string; week?: string } {
  if (period.kind === "day") {
    return { month: monthKey(period.start), week: weekKey(period.start) };
  }
  if (period.kind === "week") {
    // A week spanning two months belongs to the month of its Thursday.
    return { month: monthKey(addDays(period.start, 3)) };
  }
  return {};
}

/** Weeks touching a month, or the 7 days of a week. Days have none. */
export function childKeys(period: Period): string[] {
  if (period.kind === "week") {
    return Array.from({ length: 7 }, (_, i) => addDays(period.start, i));
  }
  if (period.kind === "month") {
    const keys: string[] = [];
    for (let monday = mondayOf(period.start); monday <= period.end;) {
      keys.push(weekKey(monday));
      monday = addDays(monday, 7);
    }
    return keys;
  }
  return [];
}

function format(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: "UTC",
  }).format(toUtcDate(iso));
}

/** "Tuesday, 1 December 2026", "Week 49", "December 2026". */
export function periodTitle(period: Period): string {
  if (period.kind === "day") {
    return format(period.start, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  if (period.kind === "week") return `Week ${isoWeek(period.start).week}`;
  return format(period.start, { month: "long", year: "numeric" });
}

/** "30 Nov – 6 Dec 2026" for weeks, the week number for days. */
export function periodSubtitle(period: Period): string | undefined {
  if (period.kind === "week") {
    const sameYear = period.start.slice(0, 4) === period.end.slice(0, 4);
    const from = format(period.start, {
      day: "numeric",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
    });
    const to = format(period.end, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `${from} – ${to}`;
  }
  if (period.kind === "day") return `Week ${isoWeek(period.start).week}`;
  return undefined;
}

/** Short label for a link to a period: "Mon 30", "Week 49", "Dec 2026". */
export function shortLabel(key: string): string {
  const period = parsePeriod(key);
  if (!period) return key;
  if (period.kind === "day") {
    return format(period.start, { weekday: "short", day: "numeric" });
  }
  if (period.kind === "week") return `Week ${isoWeek(period.start).week}`;
  return format(period.start, { month: "short", year: "numeric" });
}
