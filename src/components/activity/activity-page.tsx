"use client";

import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { useToday } from "@/components/journal/use-today";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ACTIVITY_KINDS } from "@/lib/activity";
import { toErrorMessage } from "@/lib/client-api";
import { addDays, mondayOf, weekday } from "@/lib/journal/period";
import { ActivityLegend, ActivitySquare } from "./activity-square";
import { useActivity } from "./use-activity";

type Range = "last-year" | "this-year" | "previous-year";

function rangeFor(range: Range, today: string): { from: string; to: string } {
  const year = Number(today.slice(0, 4));
  if (range === "this-year")
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  if (range === "previous-year") {
    return { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` };
  }
  return { from: addDays(today, -364), to: today };
}

const MONTH = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  timeZone: "UTC",
});
const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/** Longest run of active days, and the run that ends today or yesterday. */
function streaks(active: Set<string>, from: string, to: string, today: string) {
  let longest = 0;
  let run = 0;
  for (let iso = from; iso <= to; iso = addDays(iso, 1)) {
    run = active.has(iso) ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let current = 0;
  let iso = active.has(today) ? today : addDays(today, -1);
  while (active.has(iso)) {
    current += 1;
    iso = addDays(iso, -1);
  }
  return { longest, current };
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold tabular-nums">{value}</span>
    </div>
  );
}

/** A year of activity, one column per week, like GitHub's contribution graph. */
export function ActivityPage() {
  const today = useToday();
  const [range, setRange] = useState<Range>("last-year");
  const bounds = today ? rangeFor(range, today) : null;
  const { byDate, isPending, error } = useActivity(
    bounds ? mondayOf(bounds.from) : null,
    bounds?.to ?? null,
  );
  const scroller = useRef<HTMLDivElement>(null);

  // Like GitHub: on a narrow screen, start scrolled to the latest weeks.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [isPending, range]);

  const year = today ? Number(today.slice(0, 4)) : null;

  let body: React.ReactNode;
  if (!today || !bounds) {
    body = <Skeleton className="h-40" />;
  } else if (error) {
    body = <p className="text-sm text-destructive">{toErrorMessage(error)}</p>;
  } else {
    const start = mondayOf(bounds.from);
    const weeks: string[][] = [];
    for (let monday = start; monday <= bounds.to; monday = addDays(monday, 7)) {
      weeks.push(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
    }
    const inRange = (iso: string) => iso >= bounds.from && iso <= bounds.to;
    const active = new Set(
      [...byDate.keys()].filter((d) => inRange(d) && (byDate.get(d) ?? 0) > 0),
    );
    const { longest, current } = streaks(active, bounds.from, bounds.to, today);
    const perWeekday = Array.from({ length: 7 }, () => 0);
    for (const d of active) perWeekday[weekday(d) - 1] += 1;
    const best = perWeekday.indexOf(Math.max(...perWeekday));
    const perKind = ACTIVITY_KINDS.map((k) => ({
      ...k,
      days: [...active].filter((d) => (byDate.get(d) ?? 0) & k.bit).length,
    }));
    const maxKind = Math.max(1, ...perKind.map((k) => k.days));

    body = (
      <>
        <div className="flex flex-col gap-2">
          <div ref={scroller} className="overflow-x-auto pb-2">
            <div className="inline-flex flex-col gap-1">
              <div className="flex gap-[3px] pl-8 text-[10px] text-muted-foreground">
                {weeks.map((week, i) => {
                  const first = week.find(inRange) ?? week[0];
                  const prev = weeks[i - 1]?.find(inRange) ?? weeks[i - 1]?.[0];
                  const label =
                    i === 0 || first.slice(5, 7) !== prev?.slice(5, 7)
                      ? MONTH.format(new Date(`${first}T00:00:00Z`))
                      : "";
                  return (
                    <span
                      key={week[0]}
                      className="w-3 overflow-visible whitespace-nowrap"
                    >
                      {label}
                    </span>
                  );
                })}
              </div>
              <div className="flex gap-[3px]">
                <div className="flex w-8 flex-col gap-[3px] text-[10px] text-muted-foreground">
                  {["Mon", "", "Wed", "", "Fri", "", ""].map((d, i) => (
                    <span key={i} className="flex h-3 items-center">
                      {d}
                    </span>
                  ))}
                </div>
                {weeks.map((week) => (
                  <div key={week[0]} className="flex flex-col gap-[3px]">
                    {week.map((iso) => (
                      <ActivitySquare
                        key={iso}
                        iso={iso}
                        kinds={byDate.get(iso) ?? 0}
                        today={iso === today}
                        future={iso > today}
                        hidden={!inRange(iso)}
                        className="size-3"
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              A shade counts how many different things you did that day.
            </span>
            <ActivityLegend />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat
            label="Active days"
            value={isPending ? "…" : String(active.size)}
          />
          <Stat
            label="Current streak"
            value={isPending ? "…" : `${current} days`}
          />
          <Stat
            label="Longest streak"
            value={isPending ? "…" : `${longest} days`}
          />
          <Stat
            label="Most active day"
            value={isPending || !active.size ? "—" : WEEKDAY_NAMES[best]}
          />
        </div>

        <section
          aria-label="Days per kind of activity"
          className="flex flex-col gap-2"
        >
          <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Days with each kind of activity
          </h2>
          <ul className="flex flex-col gap-1.5">
            {perKind.map((k) => (
              <li
                key={k.key}
                className="grid grid-cols-[9rem_1fr_2.5rem] items-center gap-2 text-sm sm:grid-cols-[11rem_1fr_3rem]"
              >
                <span className="truncate">{k.label}</span>
                <span className="h-2 bg-muted">
                  <span
                    className="block h-full bg-primary"
                    style={{ width: `${(k.days / maxKind) * 100}%` }}
                  />
                </span>
                <span className="text-right tabular-nums">{k.days}</span>
              </li>
            ))}
          </ul>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Activity"
        description="How consistently you use Sketchbook"
      />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-3 py-4 md:px-6">
        {year ? (
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={range}
            onValueChange={(v) => v && setRange(v as Range)}
            aria-label="Range"
            className="self-start"
          >
            <ToggleGroupItem
              value="last-year"
              className="px-3 data-[state=on]:bg-accent data-[state=on]:font-semibold"
            >
              Last 12 months
            </ToggleGroupItem>
            <ToggleGroupItem
              value="this-year"
              className="px-3 data-[state=on]:bg-accent data-[state=on]:font-semibold"
            >
              {year}
            </ToggleGroupItem>
            <ToggleGroupItem
              value="previous-year"
              className="px-3 data-[state=on]:bg-accent data-[state=on]:font-semibold"
            >
              {year - 1}
            </ToggleGroupItem>
          </ToggleGroup>
        ) : null}
        {body}
      </main>
    </>
  );
}
