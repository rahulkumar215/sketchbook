"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckSquare, Image as ImageIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toErrorMessage } from "@/lib/client-api";
import {
  addDays,
  childKeys,
  mondayOf,
  parsePeriod,
  periodSubtitle,
  shortLabel,
  type Period,
} from "@/lib/journal/period";
import { journalCardsQuery } from "@/lib/queries";
import type { JournalCard } from "@/lib/types";
import { cn } from "@/lib/utils";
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

/** Checklist progress, images, words: what changed on a page at a glance. */
function Stats({ card, className }: { card: JournalCard; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums",
        className,
      )}
    >
      {card.tasks ? (
        <span
          className={cn(
            "flex items-center gap-0.5",
            card.tasks.done === card.tasks.total && "text-primary",
          )}
          title="Checklist items done"
        >
          <CheckSquare className="size-3" />
          {card.tasks.done}/{card.tasks.total}
        </span>
      ) : null}
      {card.images ? (
        <span className="flex items-center gap-0.5" title="Images">
          <ImageIcon className="size-3" />
          {card.images}
        </span>
      ) : null}
      {card.words ? <span>{card.words} words</span> : null}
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

/** Loads the cards for a range and hands back a lookup by period key. */
function useCards(from: string, to: string) {
  const query = useQuery(journalCardsQuery(from, to));
  const byKey = new Map((query.data ?? []).map((c) => [c.key, c]));
  return { ...query, byKey };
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

/* ---------------- Week: 7 day cards ---------------- */

function DayCard({
  iso,
  card,
  today,
}: {
  iso: string;
  card?: JournalCard;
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
        <>
          <div className="flex-1 text-xs text-muted-foreground">
            <Preview card={card} lines={6} />
          </div>
          <Stats card={card} />
        </>
      ) : (
        <span className="text-xs text-muted-foreground/70">Nothing yet</span>
      )}
    </Link>
  );
}

export function WeekOverview({ period }: { period: Period }) {
  const today = useToday();
  const days = childKeys(period);
  const { byKey, isPending, error, refetch } = useCards(
    period.start,
    period.end,
  );

  return (
    <section aria-label="Days of this week" className="flex flex-col gap-2">
      <SectionTitle>Days</SectionTitle>
      {error ? (
        <OverviewError error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {days.map((iso) =>
            isPending ? (
              <Skeleton key={iso} className="h-14 sm:h-40" />
            ) : (
              <DayCard
                key={iso}
                iso={iso}
                card={byKey.get(iso)}
                today={iso === today}
              />
            ),
          )}
        </div>
      )}
    </section>
  );
}

/* ---------------- Month: calendar (desktop) / list (phone) ---------------- */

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

function WeekCell({ row, card }: { row: WeekRow; card?: JournalCard }) {
  return (
    <Link
      href={href(row.key)}
      className="flex min-w-0 flex-col gap-1 border bg-muted/40 p-2 text-xs transition-colors hover:bg-accent"
    >
      <span className="font-medium">{shortLabel(row.key)}</span>
      {card ? (
        <>
          <div className="flex-1 text-[11px] text-muted-foreground">
            <Preview card={card} lines={3} />
          </div>
          <Stats card={card} />
        </>
      ) : (
        <span className="text-[11px] text-muted-foreground/70">No plan</span>
      )}
    </Link>
  );
}

function DayCell({
  iso,
  card,
  inMonth,
  today,
}: {
  iso: string;
  card?: JournalCard;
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
      {card ? (
        <>
          <div className="flex-1 text-[11px] leading-snug">
            <Preview card={card} lines={3} />
          </div>
          <Stats card={card} className="gap-x-1.5" />
        </>
      ) : null}
    </Link>
  );
}

/** Phone: one block per week, days as compact rows (in-month days only). */
function MonthList({
  rows,
  byKey,
  period,
  today,
}: {
  rows: WeekRow[];
  byKey: Map<string, JournalCard>;
  period: Period;
  today: string | null;
}) {
  return (
    <div className="flex flex-col gap-3 md:hidden">
      {rows.map((row) => {
        const week = byKey.get(row.key);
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
            </Link>
            {days.map((iso) => {
              const card = byKey.get(iso);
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
                      <>
                        <span className="truncate text-xs">
                          {card.preview[0] ?? ""}
                        </span>
                        <Stats card={card} />
                      </>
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
  const { byKey, isPending, error, refetch } = useCards(from, to);

  return (
    <section
      aria-label="Weeks and days of this month"
      className="flex flex-col gap-2"
    >
      <SectionTitle>Weeks and days</SectionTitle>
      {error ? (
        <OverviewError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <Skeleton className="h-96" />
      ) : (
        <>
          <MonthList rows={rows} byKey={byKey} period={period} today={today} />
          <div className="hidden grid-cols-[minmax(7rem,1.3fr)_repeat(7,minmax(0,1fr))] gap-1 md:grid">
            <span />
            {WEEKDAYS.map((d) => (
              <span
                key={d}
                className="px-1.5 text-[11px] text-muted-foreground"
              >
                {d}
              </span>
            ))}
            {rows.map((row) => (
              <div key={row.key} className="contents">
                <WeekCell row={row} card={byKey.get(row.key)} />
                {row.days.map((iso) => (
                  <DayCell
                    key={iso}
                    iso={iso}
                    card={byKey.get(iso)}
                    inMonth={iso >= period.start && iso <= period.end}
                    today={iso === today}
                  />
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
