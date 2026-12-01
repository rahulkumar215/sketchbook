"use client";

import Link from "next/link";
import { heatStyle, type HeatLevel } from "@/components/journal/signals";
import { activityLevel, kindsOf } from "@/lib/activity";
import { cn } from "@/lib/utils";

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));

export function activityLabel(iso: string, kinds: number): string {
  const done = kindsOf(kinds).map((k) => k.label.toLowerCase());
  return `${longDate(iso)}: ${done.length ? done.join(", ") : "no activity"}`;
}

/** One day: empty days are a faint block, active days a heat step. */
export function ActivitySquare({
  iso,
  kinds,
  today,
  future,
  hidden,
  className,
}: {
  iso: string;
  kinds: number;
  today?: boolean;
  future?: boolean;
  /** Outside the range shown: keeps its place in the grid, draws nothing. */
  hidden?: boolean;
  className?: string;
}) {
  if (hidden) return <span className={cn("block", className)} aria-hidden />;
  if (future) {
    return (
      <span
        className={cn("block border border-dashed border-border", className)}
        aria-hidden
      />
    );
  }
  const level = activityLevel(kinds);
  const label = activityLabel(iso, kinds);
  return (
    <Link
      href={`/journal/${iso}`}
      title={label}
      aria-label={label}
      style={level ? heatStyle((level + 1) as HeatLevel) : undefined}
      className={cn(
        "block transition-opacity hover:opacity-75",
        !level && "bg-muted dark:bg-muted/60",
        // Inset, so today stays the same size and in line with its row.
        today && "ring-1 ring-foreground ring-inset",
        className,
      )}
    />
  );
}

export function ActivityLegend({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-1 text-[10px] text-muted-foreground",
        className,
      )}
    >
      <span>Less</span>
      <span className="size-2.5 bg-muted dark:bg-muted/60" aria-hidden />
      {([2, 3, 4, 5] as const).map((l) => (
        <span key={l} className="size-2.5" style={heatStyle(l)} aria-hidden />
      ))}
      <span>More</span>
    </div>
  );
}
