/**
 * Repeat rules for planner tasks. A repeating task is one row with a rule;
 * these functions decide which days it falls on. Dates are "YYYY-MM-DD".
 */
import { addDays, toUtcDate, weekday } from "@/lib/journal/period";

export type RepeatKind = "daily" | "weekly" | "interval" | "monthly";

export type RepeatRule = {
  kind: RepeatKind;
  /** weekly: ISO weekdays, 1 = Monday … 7 = Sunday. */
  days: number[];
  /** interval: every N days, counted from `start`. */
  every: number | null;
  start: string;
  end: string | null;
};

const DAY_MS = 86_400_000;
const WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function daysBetween(from: string, to: string): number {
  return Math.round(
    (toUtcDate(to).getTime() - toUtcDate(from).getTime()) / DAY_MS,
  );
}

function lastDayOfMonth(iso: string): number {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Does the rule put the task on this day? */
export function occursOn(rule: RepeatRule, iso: string): boolean {
  if (iso < rule.start || (rule.end && iso > rule.end)) return false;
  switch (rule.kind) {
    case "daily":
      return true;
    case "weekly":
      return rule.days.includes(weekday(iso));
    case "interval": {
      const every = Math.max(1, rule.every ?? 1);
      return daysBetween(rule.start, iso) % every === 0;
    }
    case "monthly": {
      // Same day of the month as the start; the 31st falls on the last day
      // of shorter months.
      const want = Number(rule.start.slice(8));
      const day = Number(iso.slice(8));
      return day === Math.min(want, lastDayOfMonth(iso));
    }
  }
}

/** The next day on or after `from` that the rule falls on, within a year. */
export function nextOccurrence(rule: RepeatRule, from: string): string | null {
  for (let i = 0; i < 366; i++) {
    const iso = addDays(from, i);
    if (rule.end && iso > rule.end) return null;
    if (occursOn(rule, iso)) return iso;
  }
  return null;
}

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** "Every day", "Mon, Wed, Fri", "Every 3 days", "Monthly on the 5th". */
export function describeRule(rule: RepeatRule): string {
  switch (rule.kind) {
    case "daily":
      return "Every day";
    case "weekly": {
      const days = [...rule.days].sort((a, b) => a - b);
      if (days.length === 7) return "Every day";
      if (days.join() === "1,2,3,4,5") return "Weekdays";
      if (days.join() === "6,7") return "Weekends";
      return days.map((d) => WEEKDAY_NAMES[d - 1]).join(", ");
    }
    case "interval": {
      const every = Math.max(1, rule.every ?? 1);
      return every === 1 ? "Every day" : `Every ${every} days`;
    }
    case "monthly":
      return `Monthly on the ${ordinal(Number(rule.start.slice(8)))}`;
  }
}

export { WEEKDAY_NAMES };
