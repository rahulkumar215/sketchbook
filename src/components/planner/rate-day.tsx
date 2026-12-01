"use client";

import { useQuery } from "@tanstack/react-query";
import {
  RATINGS,
  heatStyle,
  type HeatLevel,
} from "@/components/journal/signals";
import { useToday } from "@/components/journal/use-today";
import { plannerDayQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { usePlannerActions } from "./use-planner";

const SCORES = [1, 2, 3, 4, 5] as const;

/**
 * Productivity, mood and health, 1-5 each. Tapping the chosen score again
 * clears it. Scores fill up to the choice in the heatmap's colour for it.
 */
export function RateDay({ date }: { date: string }) {
  const today = useToday();
  const actions = usePlannerActions();
  const { data } = useQuery(plannerDayQuery(date, date === today));
  if (!data) return null;

  return (
    <section
      aria-label="Rate your day"
      className="flex flex-col gap-2.5 border p-3"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">Rate your day</h2>
        <span className="text-[11px] text-muted-foreground">
          1 low · 5 high
        </span>
      </div>
      {RATINGS.map(({ key, label, icon: Icon }) => {
        const value = data.rating[key];
        return (
          <div key={key} className="flex items-center gap-2">
            <span className="flex w-28 shrink-0 items-center gap-1.5 text-xs">
              <Icon className="size-3.5 text-muted-foreground" aria-hidden />
              {label}
            </span>
            <div
              role="radiogroup"
              aria-label={label}
              className="flex flex-1 gap-1"
            >
              {SCORES.map((n) => {
                const filled = value !== null && n <= value;
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={value === n}
                    aria-label={`${label} ${n} of 5`}
                    onClick={() =>
                      void actions.setRating(date, {
                        [key]: value === n ? null : n,
                      })
                    }
                    style={filled ? heatStyle(value as HeatLevel) : undefined}
                    className={cn(
                      "h-9 min-w-0 flex-1 border text-xs tabular-nums transition-colors sm:h-7",
                      filled ? "border-transparent" : "hover:bg-accent",
                      value === n && "font-semibold",
                    )}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
