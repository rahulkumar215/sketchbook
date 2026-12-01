"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActivitySquare } from "@/components/activity/activity-square";
import { useActivity } from "@/components/activity/use-activity";
import { useToday } from "@/components/journal/use-today";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { addDays, monthKey, parsePeriod, weekday } from "@/lib/journal/period";

export function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

const monthName = (key: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(
    new Date(`${key}-01T00:00:00Z`),
  );

/** A month of consistency, GitHub style, above the account menu. */
export function NavActivity() {
  const today = useToday();
  const { setOpenMobile } = useSidebar();
  const [offset, setOffset] = useState(0);
  const key = today ? shiftMonth(monthKey(today), offset) : null;
  const period = key ? parsePeriod(key) : null;
  const { byDate, isPending } = useActivity(
    period?.start ?? null,
    period?.end ?? null,
  );

  if (!period || !today || !key) {
    return <Skeleton className="h-36 group-data-[collapsible=icon]:hidden" />;
  }

  const days: string[] = [];
  for (let iso = period.start; iso <= period.end; iso = addDays(iso, 1)) {
    days.push(iso);
  }
  const active = days.filter((d) => byDate.get(d)).length;
  const lead = weekday(period.start) - 1;
  // Days in a row up to today, this month; a quiet today doesn't break it yet.
  let streak = 0;
  let day = byDate.get(today) ? today : addDays(today, -1);
  while (day >= period.start && byDate.get(day)) {
    streak += 1;
    day = addDays(day, -1);
  }

  return (
    <div className="flex flex-col gap-1.5 border p-2 group-data-[collapsible=icon]:hidden">
      <div className="flex items-center gap-1">
        <Link
          href="/activity"
          onClick={() => setOpenMobile(false)}
          className="min-w-0 flex-1 truncate text-xs font-medium hover:underline"
          title="See the full activity graph"
        >
          {monthName(key)} activity
        </Link>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Previous month"
          onClick={() => setOffset((o) => o - 1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Next month"
          disabled={offset >= 0}
          onClick={() => setOffset((o) => o + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
      <div className="flex items-start gap-3">
        <div className="grid shrink-0 grid-cols-[repeat(7,0.875rem)] gap-[3px]">
          {WEEKDAYS.map((d, i) => (
            <span
              key={i}
              className="text-center text-[9px] leading-3 text-muted-foreground"
              aria-hidden
            >
              {d}
            </span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`lead-${i}`} />
          ))}
          {days.map((iso) => (
            <ActivitySquare
              key={iso}
              iso={iso}
              kinds={byDate.get(iso) ?? 0}
              today={iso === today}
              future={iso > today}
              className="size-3.5"
            />
          ))}
        </div>
        <dl className="flex min-w-0 flex-1 flex-col gap-2 pt-3.5 text-[11px] tabular-nums">
          <div>
            <dt className="text-muted-foreground">Active days</dt>
            <dd className="text-sm font-medium">{isPending ? "…" : active}</dd>
          </div>
          {offset === 0 ? (
            <div>
              <dt className="text-muted-foreground">Streak</dt>
              <dd className="text-sm font-medium">
                {isPending ? "…" : `${streak} day${streak === 1 ? "" : "s"}`}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </div>
  );
}
