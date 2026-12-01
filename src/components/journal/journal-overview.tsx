"use client";

import { useQuery } from "@tanstack/react-query";
import { Image as ImageIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toErrorMessage } from "@/lib/client-api";
import {
  addDays,
  childKeys,
  mondayOf,
  parsePeriod,
  periodSubtitle,
  shortLabel,
  weekday,
  type Period,
} from "@/lib/journal/period";
import { formatMinutes, scoreLevel } from "@/lib/planner/time";
import { daySignalsQuery, journalCardsQuery } from "@/lib/queries";
import type { DaySignal, JournalCard, RatingKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  combineSignals,
  heatStyle,
  RATINGS,
  RatingChips,
  TaskChip,
  taskLevel,
  TimeChip,
  tickTotals,
  type HeatLevel,
  type PeriodSignal,
} from "./signals";
import { useToday } from "./use-today";

const href = (key: string) => `/journal/${key}`;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Day number, with the month on the 1st so month boundaries are clear. */
function dayNumber(iso: string): string {
  const day = Number(iso.slice(8));
  if (day !== 1) return String(day);
  const month = new Intl.DateTimeFormat("en-GB", {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
  return `1 ${month}`;
}

/** Ticks, ratings, images, words: a page's signal at a glance. */
function Stats({
  card,
  signal,
  rating,
  words = true,
  className,
}: {
  card?: JournalCard;
  signal?: {
    tasks: { done: number; total: number } | null;
    time?: { minutes: number; score: number | null } | null;
  };
  rating?: PeriodSignal["averages"] | DaySignal["rating"];
  words?: boolean;
  className?: string;
}) {
  const ticks = tickTotals(signal, card);
  if (
    !ticks &&
    !rating &&
    !signal?.time &&
    !card?.images &&
    !(words && card?.words)
  ) {
    return null;
  }
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums",
        className,
      )}
    >
      <TaskChip tasks={ticks} />
      <RatingChips rating={rating} />
      <TimeChip time={signal?.time} />
      {card?.images ? (
        <span className="flex items-center gap-0.5" title="Images">
          <ImageIcon className="size-3" aria-hidden />
          {card.images}
        </span>
      ) : null}
      {words && card?.words ? <span>{card.words} words</span> : null}
    </div>
  );
}

function Preview({ card, lines }: { card: JournalCard; lines: number }) {
  return (
    <ul className="flex min-w-0 flex-col gap-0.5">
      {card.preview.slice(0, lines).map((line, i) => (
        <li key={i} className="truncate">
          {line}
        </li>
      ))}
    </ul>
  );
}

/** Journal cards and day signals for a range, looked up by key or date. */
function useOverview(from: string, to: string) {
  const cards = useQuery(journalCardsQuery(from, to));
  const signals = useQuery(daySignalsQuery(from, to));
  return {
    cardByKey: new Map((cards.data ?? []).map((c) => [c.key, c])),
    signalByDate: new Map((signals.data ?? []).map((s) => [s.date, s])),
    isPending: cards.isPending || signals.isPending,
    error: cards.error ?? signals.error,
    refetch: () => {
      void cards.refetch();
      void signals.refetch();
    },
  };
}

function OverviewError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div className="flex items-center gap-3 border p-3 text-sm">
      <span className="text-destructive">{toErrorMessage(error)}</span>
      <Button variant="outline" size="xs" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
      {children}
    </h2>
  );
}

const formatAvg = (n: number) => n.toFixed(1);

/** "Tasks 12/20 (60%) · Productivity 3.6 · …" for a week or month. */
function PeriodTotals({
  summary,
  daysWritten,
}: {
  summary: PeriodSignal;
  daysWritten: number;
}) {
  const { tasks, averages, time } = summary;
  const rated = RATINGS.filter(({ key }) => averages[key] !== null);
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:flex sm:flex-wrap sm:gap-x-6">
      <div>
        <dt className="text-[11px] text-muted-foreground">Tasks done</dt>
        <dd className="tabular-nums">
          {tasks
            ? `${tasks.done}/${tasks.total} (${Math.round((tasks.done / tasks.total) * 100)}%)`
            : "—"}
        </dd>
      </div>
      <div>
        <dt className="text-[11px] text-muted-foreground">Days written</dt>
        <dd className="tabular-nums">{daysWritten}</dd>
      </div>
      {time ? (
        <div>
          <dt className="text-[11px] text-muted-foreground">
            Time score (avg) · logged
          </dt>
          <dd className="tabular-nums">
            {time.score ?? "—"} · {formatMinutes(time.minutes)}
          </dd>
        </div>
      ) : null}
      {rated.length ? (
        rated.map(({ key, label, icon: Icon }) => (
          <div key={key}>
            <dt className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Icon className="size-3" aria-hidden /> {label} (avg)
            </dt>
            <dd className="tabular-nums">{formatAvg(averages[key]!)} / 5</dd>
          </div>
        ))
      ) : (
        <div>
          <dt className="text-[11px] text-muted-foreground">Ratings</dt>
          <dd className="text-muted-foreground">None yet</dd>
        </div>
      )}
    </dl>
  );
}

/* ---------------- Week: 7 day cards ---------------- */

function DayCard({
  iso,
  card,
  signal,
  today,
}: {
  iso: string;
  card?: JournalCard;
  signal?: DaySignal;
  today: boolean;
}) {
  return (
    <Link
      href={href(iso)}
      className={cn(
        "flex min-w-0 flex-col gap-2 border bg-card p-3 text-sm transition-colors hover:bg-accent sm:min-h-40",
        today && "border-primary ring-1 ring-primary",
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{shortLabel(iso)}</span>
        {today ? (
          <span className="text-[11px] font-medium text-primary">Today</span>
        ) : null}
      </div>
      {card ? (
        <div className="flex-1 text-xs text-muted-foreground">
          <Preview card={card} lines={6} />
        </div>
      ) : (
        <span className="flex-1 text-xs text-muted-foreground/70">
          {signal ? "No journal" : "Nothing yet"}
        </span>
      )}
      <Stats card={card} signal={signal} rating={signal?.rating} />
    </Link>
  );
}

export function WeekOverview({ period }: { period: Period }) {
  const today = useToday();
  const days = childKeys(period);
  const { cardByKey, signalByDate, isPending, error, refetch } = useOverview(
    period.start,
    period.end,
  );

  return (
    <section aria-label="Days of this week" className="flex flex-col gap-3">
      {error ? (
        <OverviewError error={error} onRetry={refetch} />
      ) : isPending ? (
        <>
          <Skeleton className="h-10" />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {days.map((iso) => (
              <Skeleton key={iso} className="h-14 sm:h-40" />
            ))}
          </div>
        </>
      ) : (
        <>
          <PeriodTotals
            summary={combineSignals(days.map((d) => signalByDate.get(d)))}
            daysWritten={days.filter((d) => cardByKey.has(d)).length}
          />
          <SectionTitle>Days</SectionTitle>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {days.map((iso) => (
              <DayCard
                key={iso}
                iso={iso}
                card={cardByKey.get(iso)}
                signal={signalByDate.get(iso)}
                today={iso === today}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/* ---------------- Month: heatmap, calendar (desktop) / list (phone) ---------------- */

type Metric = "tasks" | RatingKey | "time";
const METRICS: { value: Metric; label: string }[] = [
  { value: "tasks", label: "Tasks" },
  ...RATINGS.map(({ key, label }) => ({ value: key, label })),
  { value: "time", label: "Time" },
];

function heatFor(
  metric: Metric,
  signal: DaySignal | undefined,
): { level: HeatLevel; text: string } | null {
  if (!signal) return null;
  if (metric === "tasks") {
    const t = signal.tasks;
    if (!t) return null;
    const pct = Math.round((t.done / t.total) * 100);
    return {
      level: taskLevel(t),
      text: `${t.done}/${t.total} tasks (${pct}%)`,
    };
  }
  if (metric === "time") {
    const score = signal.time?.score;
    if (score == null) return null;
    return { level: scoreLevel(score), text: `Time score ${score}/100` };
  }
  const value = signal.rating?.[metric];
  if (!value) return null;
  const label = RATINGS.find((r) => r.key === metric)!.label;
  return { level: value as HeatLevel, text: `${label} ${value}/5` };
}

/** One square per day, coloured by tasks done or a rating. */
function MonthHeatmap({
  period,
  signalByDate,
  today,
}: {
  period: Period;
  signalByDate: Map<string, DaySignal>;
  today: string | null;
}) {
  const [metric, setMetric] = useState<Metric>("tasks");
  const days: string[] = [];
  for (let iso = period.start; iso <= period.end; iso = addDays(iso, 1)) {
    days.push(iso);
  }
  const lead = weekday(period.start) - 1;

  return (
    <div className="flex w-full flex-col gap-2 md:max-w-sm">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={metric}
        onValueChange={(v) => v && setMetric(v as Metric)}
        aria-label="Colour days by"
        className="flex w-full"
      >
        {METRICS.map((m) => (
          <ToggleGroupItem
            key={m.value}
            value={m.value}
            className="flex-1 px-1 text-[11px] data-[state=on]:bg-accent data-[state=on]:font-semibold"
          >
            {m.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d[0]}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {days.map((iso) => {
          const heat = heatFor(metric, signalByDate.get(iso));
          const label = `${shortLabel(iso)}: ${heat?.text ?? "nothing yet"}`;
          return (
            <Link
              key={iso}
              href={href(iso)}
              title={label}
              aria-label={label}
              style={heat ? heatStyle(heat.level) : undefined}
              className={cn(
                "flex aspect-square items-center justify-center text-[11px] tabular-nums transition-opacity hover:opacity-80",
                !heat && "border border-dashed text-muted-foreground",
                iso === today &&
                  "ring-2 ring-foreground ring-offset-1 ring-offset-background",
              )}
            >
              {Number(iso.slice(8))}
            </Link>
          );
        })}
      </div>
      <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
        <span>{metric === "tasks" ? "Fewer done" : "Low"}</span>
        {([1, 2, 3, 4, 5] as const).map((l) => (
          <span key={l} className="size-3" style={heatStyle(l)} aria-hidden />
        ))}
        <span>{metric === "tasks" ? "All done" : "High"}</span>
        <span className="ml-auto flex items-center gap-1">
          <span className="size-3 border border-dashed" aria-hidden /> No data
        </span>
      </div>
    </div>
  );
}

type WeekRow = { key: string; days: string[] };

function monthRows(period: Period): WeekRow[] {
  return childKeys(period).map((key) => {
    const week = parsePeriod(key)!;
    return {
      key,
      days: Array.from({ length: 7 }, (_, i) => addDays(week.start, i)),
    };
  });
}

function WeekCell({
  row,
  card,
  summary,
}: {
  row: WeekRow;
  card?: JournalCard;
  summary: PeriodSignal;
}) {
  return (
    <Link
      href={href(row.key)}
      className="flex min-w-0 flex-col gap-1 border bg-muted/40 p-2 text-xs transition-colors hover:bg-accent"
    >
      <span className="font-medium">{shortLabel(row.key)}</span>
      {card ? (
        <div className="flex-1 text-[11px] text-muted-foreground">
          <Preview card={card} lines={3} />
        </div>
      ) : (
        <span className="flex-1 text-[11px] text-muted-foreground/70">
          No plan
        </span>
      )}
      <Stats
        card={card}
        signal={summary}
        rating={summary.averages}
        words={false}
      />
    </Link>
  );
}

function DayCell({
  iso,
  card,
  signal,
  inMonth,
  today,
}: {
  iso: string;
  card?: JournalCard;
  signal?: DaySignal;
  inMonth: boolean;
  today: boolean;
}) {
  return (
    <Link
      href={href(iso)}
      aria-label={shortLabel(iso)}
      className={cn(
        "flex min-h-24 min-w-0 flex-col gap-1 border p-1.5 text-xs transition-colors hover:bg-accent",
        !inMonth && "opacity-45",
        today && "border-primary ring-1 ring-primary",
      )}
    >
      <span
        className={cn(
          "tabular-nums",
          today ? "font-semibold text-primary" : "text-muted-foreground",
        )}
      >
        {dayNumber(iso)}
      </span>
      <div className="flex-1 text-[11px] leading-snug">
        {card ? <Preview card={card} lines={3} /> : null}
      </div>
      <Stats
        card={card}
        signal={signal}
        rating={signal?.rating}
        words={false}
        className="gap-x-1.5"
      />
    </Link>
  );
}

/** Phone: one block per week, days as compact rows (in-month days only). */
function MonthList({
  rows,
  cardByKey,
  signalByDate,
  period,
  today,
}: {
  rows: WeekRow[];
  cardByKey: Map<string, JournalCard>;
  signalByDate: Map<string, DaySignal>;
  period: Period;
  today: string | null;
}) {
  return (
    <div className="flex flex-col gap-3 md:hidden">
      {rows.map((row) => {
        const week = cardByKey.get(row.key);
        const summary = combineSignals(
          row.days.map((d) => signalByDate.get(d)),
        );
        const days = row.days.filter(
          (iso) => iso >= period.start && iso <= period.end,
        );
        return (
          <div key={row.key} className="flex flex-col border">
            <Link
              href={href(row.key)}
              className="flex flex-col gap-1 border-b bg-muted/40 p-2.5 text-sm hover:bg-accent"
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{shortLabel(row.key)}</span>
                <span className="text-[11px] text-muted-foreground">
                  {periodSubtitle(parsePeriod(row.key)!)}
                </span>
              </span>
              {week ? (
                <div className="text-xs text-muted-foreground">
                  <Preview card={week} lines={2} />
                </div>
              ) : null}
              <Stats
                card={week}
                signal={summary}
                rating={summary.averages}
                words={false}
              />
            </Link>
            {days.map((iso) => {
              const card = cardByKey.get(iso);
              const signal = signalByDate.get(iso);
              const isToday = iso === today;
              return (
                <Link
                  key={iso}
                  href={href(iso)}
                  className={cn(
                    "flex min-h-11 items-center gap-3 border-b px-2.5 py-1.5 text-sm last:border-b-0 hover:bg-accent",
                    isToday && "bg-primary/5",
                  )}
                >
                  <span
                    className={cn(
                      "w-12 shrink-0 text-xs tabular-nums",
                      isToday
                        ? "font-semibold text-primary"
                        : "text-muted-foreground",
                    )}
                  >
                    {shortLabel(iso)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    {card ? (
                      <span className="truncate text-xs">
                        {card.preview[0] ?? ""}
                      </span>
                    ) : null}
                    {card || signal ? (
                      <Stats
                        card={card}
                        signal={signal}
                        rating={signal?.rating}
                        words={false}
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground/60">
                        —
                      </span>
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function MonthOverview({ period }: { period: Period }) {
  const today = useToday();
  const rows = monthRows(period);
  const from = mondayOf(period.start);
  const to = addDays(mondayOf(period.end), 6);
  const { cardByKey, signalByDate, isPending, error, refetch } = useOverview(
    from,
    to,
  );
  const monthDays: string[] = [];
  for (let iso = period.start; iso <= period.end; iso = addDays(iso, 1)) {
    monthDays.push(iso);
  }

  if (error) return <OverviewError error={error} onRetry={refetch} />;
  if (isPending) return <Skeleton className="h-96" />;

  return (
    <>
      <section
        aria-label="This month at a glance"
        className="flex flex-col gap-4 md:flex-row md:items-start md:gap-8"
      >
        <MonthHeatmap
          period={period}
          signalByDate={signalByDate}
          today={today}
        />
        <div className="flex flex-col gap-2">
          <SectionTitle>This month</SectionTitle>
          <PeriodTotals
            summary={combineSignals(monthDays.map((d) => signalByDate.get(d)))}
            daysWritten={monthDays.filter((d) => cardByKey.has(d)).length}
          />
        </div>
      </section>
      <section
        aria-label="Weeks and days of this month"
        className="flex flex-col gap-2"
      >
        <SectionTitle>Weeks and days</SectionTitle>
        <MonthList
          rows={rows}
          cardByKey={cardByKey}
          signalByDate={signalByDate}
          period={period}
          today={today}
        />
        <div className="hidden grid-cols-[minmax(7rem,1.3fr)_repeat(7,minmax(0,1fr))] gap-1 md:grid">
          <span />
          {WEEKDAYS.map((d) => (
            <span key={d} className="px-1.5 text-[11px] text-muted-foreground">
              {d}
            </span>
          ))}
          {rows.map((row) => (
            <div key={row.key} className="contents">
              <WeekCell
                row={row}
                card={cardByKey.get(row.key)}
                summary={combineSignals(
                  row.days.map((d) => signalByDate.get(d)),
                )}
              />
              {row.days.map((iso) => (
                <DayCell
                  key={iso}
                  iso={iso}
                  card={cardByKey.get(iso)}
                  signal={signalByDate.get(iso)}
                  inMonth={iso >= period.start && iso <= period.end}
                  today={iso === today}
                />
              ))}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
