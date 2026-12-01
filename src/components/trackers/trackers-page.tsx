"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Settings2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { shiftMonth } from "@/components/app-sidebar/nav-activity";
import { heatStyle, type HeatLevel } from "@/components/journal/signals";
import { useToday } from "@/components/journal/use-today";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toErrorMessage } from "@/lib/client-api";
import {
  addDays,
  monthKey,
  parsePeriod,
  shortLabel,
  weekday,
} from "@/lib/journal/period";
import {
  budgetQuery,
  categoriesQuery,
  expensesQuery,
  trackerEntriesQuery,
  trackersQuery,
} from "@/lib/queries";
import { formatRupees, paiseToInput, parseRupees } from "@/lib/trackers/money";
import type { Expense, ExpenseCategory, Tracker } from "@/lib/types";
import { cn } from "@/lib/utils";
import { categoryLabel, ExpenseDialog } from "./expense-form";
import { ManageCategories, ManageTrackers } from "./manage";
import {
  formatValue,
  goalText,
  meetsGoal,
  useTrackerActions,
} from "./use-trackers";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

const monthTitle = (key: string) =>
  new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${key}-01T00:00:00Z`));

function daysOf(start: string, end: string): string[] {
  const days: string[] = [];
  for (let iso = start; iso <= end; iso = addDays(iso, 1)) days.push(iso);
  return days;
}

/** A month as a 7-column calendar of small squares. */
function MonthGrid({
  days,
  cell,
}: {
  days: string[];
  cell: (iso: string) => {
    level: HeatLevel | null;
    label: string;
    future: boolean;
  };
}) {
  const lead = weekday(days[0]) - 1;
  return (
    <div className="flex w-full max-w-xs flex-col gap-1">
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground">
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {days.map((iso) => {
          const { level, label, future } = cell(iso);
          return (
            <Link
              key={iso}
              href={`/journal/${iso}`}
              title={label}
              aria-label={label}
              style={level ? heatStyle(level) : undefined}
              className={cn(
                "flex aspect-square items-center justify-center text-[10px] tabular-nums hover:opacity-80",
                !level && "border border-dashed text-muted-foreground",
                future && "opacity-40",
              )}
            >
              {Number(iso.slice(8))}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function BudgetEditor({
  budget,
  onDone,
}: {
  budget: number | null;
  onDone: () => void;
}) {
  const actions = useTrackerActions();
  const [text, setText] = useState(budget ? paiseToInput(budget) : "");
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    const value = text.trim() === "" ? null : parseRupees(text);
    if (text.trim() !== "" && value === null) {
      return setError("Enter an amount, like 15000");
    }
    await actions.setBudget(value);
    onDone();
  }

  return (
    <form
      onSubmit={save}
      noValidate
      className="flex flex-wrap items-center gap-2"
    >
      <div className="relative">
        <span
          className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground"
          aria-hidden
        >
          ₹
        </span>
        <Input
          aria-label="Monthly budget"
          inputMode="decimal"
          value={text}
          placeholder="No budget"
          onChange={(e) => setText(e.target.value)}
          className="w-36 pl-6 tabular-nums"
          autoFocus
        />
      </div>
      <Button type="submit" size="sm">
        Save
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={onDone}>
        Cancel
      </Button>
      <span className="w-full text-[11px] text-muted-foreground">
        Leave it empty to remove the budget.
      </span>
      {error ? (
        <p role="alert" className="w-full text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function Spending({
  month,
  today,
  categories,
}: {
  month: string;
  today: string;
  categories: ExpenseCategory[];
}) {
  const period = parsePeriod(month)!;
  const expenses = useQuery(expensesQuery(period.start, period.end));
  const budget = useQuery(budgetQuery);
  const [editingBudget, setEditingBudget] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  if (expenses.error) {
    return (
      <p className="text-sm text-destructive">
        {toErrorMessage(expenses.error)}
      </p>
    );
  }
  if (!expenses.data || !budget.data) return <Skeleton className="h-64" />;

  const list = expenses.data;
  const total = list.reduce((sum, e) => sum + e.amount, 0);
  const monthly = budget.data.monthly;
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const byDay = new Map<string, number>();
  for (const e of list) byDay.set(e.date, (byDay.get(e.date) ?? 0) + e.amount);
  const maxDay = Math.max(0, ...byDay.values());
  const byCategory = categories
    .map((c) => ({
      category: c,
      amount: list
        .filter((e) => e.categoryId === c.id)
        .reduce((sum, e) => sum + e.amount, 0),
    }))
    .filter((c) => c.amount)
    .sort((a, b) => b.amount - a.amount);
  const days = daysOf(period.start, period.end);
  const isCurrent = today >= period.start && today <= period.end;
  const daysLeft = isCurrent ? days.filter((d) => d >= today).length : 0;
  const groups = [...Map.groupBy([...list].reverse(), (e) => e.date)];

  return (
    <section aria-label="Spending" className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">Spending</h2>
      <div className="flex flex-col gap-2 border p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {formatRupees(total)}
            </span>
            <span className="text-xs text-muted-foreground">
              {monthly ? `of ${formatRupees(monthly)} budget` : "spent"}
            </span>
          </div>
          {!editingBudget ? (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setEditingBudget(true)}
            >
              <Pencil /> {monthly ? "Budget" : "Set a budget"}
            </Button>
          ) : null}
        </div>
        {editingBudget ? (
          <BudgetEditor
            budget={monthly}
            onDone={() => setEditingBudget(false)}
          />
        ) : monthly ? (
          <>
            <div
              className="h-2 bg-muted"
              role="progressbar"
              aria-label="Budget used"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(100, Math.round((total / monthly) * 100))}
            >
              <div
                className={cn(
                  "h-full",
                  total > monthly ? "bg-destructive" : "bg-primary",
                )}
                style={{ width: `${Math.min(100, (total / monthly) * 100)}%` }}
              />
            </div>
            <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
              {total > monthly ? (
                <>
                  <TriangleAlert className="size-3 text-destructive" />
                  Over by {formatRupees(total - monthly)}
                </>
              ) : (
                `${formatRupees(monthly - total)} left${isCurrent ? ` · ${daysLeft} day${daysLeft === 1 ? "" : "s"} to go` : ""}`
              )}
            </span>
          </>
        ) : null}
      </div>

      {list.length ? (
        <div className="grid gap-6 md:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              By day
            </h3>
            <MonthGrid
              days={days}
              cell={(iso) => {
                const amount = byDay.get(iso) ?? 0;
                return {
                  level: amount
                    ? (Math.max(
                        1,
                        Math.ceil((amount / maxDay) * 5),
                      ) as HeatLevel)
                    : null,
                  label: `${shortLabel(iso)}: ${amount ? formatRupees(amount) : "nothing spent"}`,
                  future: iso > today,
                };
              }}
            />
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span>Less</span>
              {([1, 2, 3, 4, 5] as const).map((l) => (
                <span
                  key={l}
                  className="size-3"
                  style={heatStyle(l)}
                  aria-hidden
                />
              ))}
              <span>More</span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              By category
            </h3>
            <ul className="flex flex-col gap-2">
              {byCategory.map(({ category, amount }) => (
                <li key={category.id} className="flex flex-col gap-1 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate">{categoryLabel(category)}</span>
                    <span className="tabular-nums">
                      {formatRupees(amount)}{" "}
                      <span className="text-xs text-muted-foreground">
                        {Math.round((amount / total) * 100)}%
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 bg-muted">
                    <div
                      className="h-full rounded-r-sm bg-primary"
                      style={{
                        width: `${(amount / byCategory[0].amount) * 100}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Nothing spent this month yet. Add spending from any day&apos;s Track
          tab.
        </p>
      )}

      {groups.length ? (
        <details className="flex flex-col gap-2">
          <summary className="cursor-pointer text-sm">
            Every entry ({list.length})
          </summary>
          <div className="mt-2 flex flex-col gap-3">
            {groups.map(([day, items]) => (
              <div key={day} className="flex flex-col">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <Link href={`/journal/${day}`} className="hover:underline">
                    {shortLabel(day)}
                  </Link>
                  <span className="tabular-nums">
                    {formatRupees(byDay.get(day) ?? 0)}
                  </span>
                </div>
                <ul className="divide-y">
                  {items.map((e) => {
                    const c = categoryById.get(e.categoryId);
                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          onClick={() => setEditing(e)}
                          className="flex w-full items-center gap-2 py-1.5 text-left text-sm hover:bg-accent/50"
                        >
                          <span className="w-28 shrink-0 truncate text-xs text-muted-foreground">
                            {c ? categoryLabel(c) : ""}
                          </span>
                          <span className="min-w-0 flex-1 truncate">
                            {e.note || "—"}
                          </span>
                          <span className="tabular-nums">
                            {formatRupees(e.amount)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      {editing ? (
        <ExpenseDialog
          key={editing.id}
          expense={editing}
          categories={categories}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </section>
  );
}

function TrackerMonth({
  tracker,
  days,
  values,
  today,
}: {
  tracker: Tracker;
  days: string[];
  values: Map<string, number>;
  today: string;
}) {
  const logged = [...values.values()];
  const average = logged.length
    ? logged.reduce((a, b) => a + b, 0) / logged.length
    : null;
  const met = logged.filter((v) => meetsGoal(tracker, v)).length;
  const unit = tracker.unit ? ` ${tracker.unit}` : "";

  return (
    <article className="flex flex-col gap-3 border p-3">
      <div className="flex flex-col">
        <h3 className="text-sm font-semibold">
          {tracker.emoji ? `${tracker.emoji} ` : ""}
          {tracker.name}
        </h3>
        {goalText(tracker) ? (
          <span className="text-[11px] text-muted-foreground">
            {goalText(tracker)}
          </span>
        ) : null}
      </div>
      <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <div>
          <dt className="text-[11px] text-muted-foreground">Average</dt>
          <dd className="tabular-nums">
            {average === null ? "—" : `${formatValue(average)}${unit}`}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Days logged</dt>
          <dd className="tabular-nums">{logged.length}</dd>
        </div>
        {tracker.goal !== null ? (
          <div>
            <dt className="text-[11px] text-muted-foreground">Goal met</dt>
            <dd className="tabular-nums">
              {met} of {logged.length}
            </dd>
          </div>
        ) : null}
      </dl>
      <MonthGrid
        days={days}
        cell={(iso) => {
          const value = values.get(iso);
          const ok = value === undefined ? null : meetsGoal(tracker, value);
          return {
            level: value === undefined ? null : ok === false ? 2 : ok ? 5 : 4,
            label: `${shortLabel(iso)}: ${value === undefined ? "not logged" : `${formatValue(value)}${unit}${ok === null ? "" : ok ? ", goal met" : ", goal missed"}`}`,
            future: iso > today,
          };
        }}
      />
      {tracker.goal !== null ? (
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="size-3" style={heatStyle(5)} aria-hidden /> Met
          </span>
          <span className="flex items-center gap-1">
            <span className="size-3" style={heatStyle(2)} aria-hidden /> Missed
          </span>
          <span className="flex items-center gap-1">
            <span className="size-3 border border-dashed" aria-hidden /> Not
            logged
          </span>
        </div>
      ) : null}
    </article>
  );
}

function Numbers({
  month,
  today,
  trackers,
}: {
  month: string;
  today: string;
  trackers: Tracker[];
}) {
  const period = parsePeriod(month)!;
  const entries = useQuery(trackerEntriesQuery(period.start, period.end));
  const active = trackers.filter((t) => !t.archived);
  if (!entries.data) return <Skeleton className="h-48" />;
  const days = daysOf(period.start, period.end);

  return (
    <section aria-label="Daily numbers" className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">Daily numbers</h2>
      {active.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {active.map((t) => (
            <TrackerMonth
              key={t.id}
              tracker={t}
              days={days}
              today={today}
              values={
                new Map(
                  entries.data
                    .filter((e) => e.trackerId === t.id)
                    .map((e) => [e.date, e.value]),
                )
              }
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No trackers yet. Add one with Manage trackers.
        </p>
      )}
    </section>
  );
}

/** Spending against a budget, and daily numbers like sleep, by month. */
export function TrackersPage() {
  const today = useToday();
  const [offset, setOffset] = useState(0);
  const categories = useQuery(categoriesQuery);
  const trackers = useQuery(trackersQuery);
  const [managing, setManaging] = useState<"categories" | "trackers" | null>(
    null,
  );
  const month = today ? shiftMonth(monthKey(today), offset) : null;
  const error = categories.error ?? trackers.error;

  return (
    <>
      <PageHeader
        title="Trackers"
        description="Spending and daily numbers"
        actions={
          month ? (
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Previous month"
                onClick={() => setOffset((o) => o - 1)}
              >
                <ChevronLeft />
              </Button>
              <span className="hidden text-sm sm:inline">
                {monthTitle(month)}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Next month"
                disabled={offset >= 0}
                onClick={() => setOffset((o) => o + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          ) : null
        }
      />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-3 py-4 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold sm:hidden">
            {month ? monthTitle(month) : ""}
          </h2>
          <div className="flex flex-wrap gap-1.5 sm:ml-auto">
            <Button
              variant="outline"
              size="sm"
              disabled={!categories.data}
              onClick={() => setManaging("categories")}
            >
              <Settings2 /> Categories
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!trackers.data}
              onClick={() => setManaging("trackers")}
            >
              <Settings2 /> Trackers
            </Button>
          </div>
        </div>
        {error ? (
          <p className="text-sm text-destructive">{toErrorMessage(error)}</p>
        ) : !month || !today || !categories.data || !trackers.data ? (
          <Skeleton className="h-96" />
        ) : (
          <>
            <Spending
              key={`spend-${month}`}
              month={month}
              today={today}
              categories={categories.data}
            />
            <Numbers
              key={`numbers-${month}`}
              month={month}
              today={today}
              trackers={trackers.data}
            />
          </>
        )}
      </main>
      {categories.data ? (
        <ManageCategories
          categories={categories.data}
          open={managing === "categories"}
          onOpenChange={(o) => setManaging(o ? "categories" : null)}
        />
      ) : null}
      {trackers.data ? (
        <ManageTrackers
          trackers={trackers.data}
          open={managing === "trackers"}
          onOpenChange={(o) => setManaging(o ? "trackers" : null)}
        />
      ) : null}
    </>
  );
}
