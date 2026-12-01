"use client";

import {
  HeartPulse,
  ListChecks,
  Smile,
  Timer,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import { formatMinutes } from "@/lib/planner/time";
import type { DayRating, DaySignal, JournalCard, RatingKey } from "@/lib/types";
import { cn } from "@/lib/utils";

export const RATINGS: { key: RatingKey; label: string; icon: LucideIcon }[] = [
  { key: "productivity", label: "Productivity", icon: Zap },
  { key: "mood", label: "Mood", icon: Smile },
  { key: "health", label: "Health", icon: HeartPulse },
];

export type HeatLevel = 1 | 2 | 3 | 4 | 5;

/** Background and ink for a heat step (see --heat-* in globals.css). */
export function heatStyle(level: HeatLevel): CSSProperties {
  return {
    backgroundColor: `var(--heat-${level})`,
    color: level >= 4 ? "var(--heat-ink-high)" : "var(--heat-ink-low)",
  };
}

/** Share of tasks done as a step: none done is 1, all done is 5. */
export function taskLevel(tasks: { done: number; total: number }): HeatLevel {
  return (1 + Math.round((tasks.done / tasks.total) * 4)) as HeatLevel;
}

export type PeriodSignal = {
  tasks: { done: number; total: number } | null;
  /** Average score over the days that have one. */
  averages: Record<RatingKey, number | null>;
  /** Minutes summed; score averaged over days that have one. */
  time: { minutes: number; score: number | null } | null;
};

/** Totals for a week or month: tasks summed, ratings averaged. */
export function combineSignals(
  signals: (DaySignal | undefined)[],
): PeriodSignal {
  let done = 0;
  let total = 0;
  let minutes = 0;
  const scores = [0, 0];
  const sums = { productivity: [0, 0], mood: [0, 0], health: [0, 0] };
  for (const s of signals) {
    if (!s) continue;
    if (s.time) {
      minutes += s.time.minutes;
      if (s.time.score !== null) {
        scores[0] += s.time.score;
        scores[1] += 1;
      }
    }
    if (s.tasks) {
      done += s.tasks.done;
      total += s.tasks.total;
    }
    for (const { key } of RATINGS) {
      const value = s.rating?.[key];
      if (value) {
        sums[key][0] += value;
        sums[key][1] += 1;
      }
    }
  }
  const avg = ([sum, n]: number[]) => (n ? sum / n : null);
  return {
    tasks: total ? { done, total } : null,
    averages: {
      productivity: avg(sums.productivity),
      mood: avg(sums.mood),
      health: avg(sums.health),
    },
    time: minutes
      ? {
          minutes,
          score: scores[1] ? Math.round(scores[0] / scores[1]) : null,
        }
      : null,
  };
}

/** ⏱ 72: the day's time score, or the logged time when only breaks count. */
export function TimeChip({
  time,
  className,
}: {
  time: { minutes: number; score: number | null } | null | undefined;
  className?: string;
}) {
  if (!time) return null;
  return (
    <span
      className={cn("flex items-center gap-0.5 tabular-nums", className)}
      title={`Time score, ${formatMinutes(time.minutes)} logged`}
      aria-label={
        time.score === null
          ? `${formatMinutes(time.minutes)} logged`
          : `Time score ${time.score} of 100, ${formatMinutes(time.minutes)} logged`
      }
    >
      <Timer className="size-3" aria-hidden />
      {time.score ?? formatMinutes(time.minutes)}
    </span>
  );
}

/** Planner tasks plus the page's own checklist items. */
export function tickTotals(
  signal?: { tasks: { done: number; total: number } | null },
  card?: JournalCard,
): { done: number; total: number } | null {
  const a = signal?.tasks;
  const b = card?.tasks;
  if (!a && !b) return null;
  return {
    done: (a?.done ?? 0) + (b?.done ?? 0),
    total: (a?.total ?? 0) + (b?.total ?? 0),
  };
}

const formatScore = (n: number) =>
  Number.isInteger(n) ? String(n) : n.toFixed(1);

/** ⚡4 ☺3 ♥5: whichever scores exist. */
export function RatingChips({
  rating,
  className,
}: {
  rating: DayRating | Record<RatingKey, number | null> | null | undefined;
  className?: string;
}) {
  if (!rating) return null;
  const shown = RATINGS.filter(({ key }) => rating[key] != null);
  if (!shown.length) return null;
  return (
    <span
      className={cn("flex items-center gap-1.5 tabular-nums", className)}
      aria-label={shown
        .map(({ key, label }) => `${label} ${formatScore(rating[key]!)} of 5`)
        .join(", ")}
    >
      {shown.map(({ key, label, icon: Icon }) => (
        <span key={key} className="flex items-center gap-0.5" title={label}>
          <Icon className="size-3" aria-hidden />
          {formatScore(rating[key]!)}
        </span>
      ))}
    </span>
  );
}

export function TaskChip({
  tasks,
  className,
}: {
  tasks: { done: number; total: number } | null;
  className?: string;
}) {
  if (!tasks) return null;
  const all = tasks.done === tasks.total;
  return (
    <span
      className={cn(
        "flex items-center gap-0.5 tabular-nums",
        all && "text-primary",
        className,
      )}
      title="Tasks and checklist items done"
      aria-label={`${tasks.done} of ${tasks.total} tasks done`}
    >
      <ListChecks className="size-3" aria-hidden />
      {tasks.done}/{tasks.total}
    </span>
  );
}
