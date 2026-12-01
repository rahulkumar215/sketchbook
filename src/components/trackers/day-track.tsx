"use client";

import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toErrorMessage } from "@/lib/client-api";
import {
  categoriesQuery,
  expensesQuery,
  trackerEntriesQuery,
  trackersQuery,
} from "@/lib/queries";
import { formatRupees } from "@/lib/trackers/money";
import type { Expense, Tracker } from "@/lib/types";
import { categoryLabel, ExpenseDialog, QuickExpense } from "./expense-form";
import { goalText, meetsGoal, useTrackerActions } from "./use-trackers";

/** One tracker's value for the day; saves when you leave the box. */
function TrackerRow({
  tracker,
  date,
  value,
}: {
  tracker: Tracker;
  date: string;
  value: number | undefined;
}) {
  const actions = useTrackerActions();
  const [text, setText] = useState(value === undefined ? "" : String(value));
  const [invalid, setInvalid] = useState(false);
  const met = value === undefined ? null : meetsGoal(tracker, value);
  const id = `tracker-${tracker.id}`;

  function commit() {
    const trimmed = text.trim();
    const next = trimmed === "" ? null : Number(trimmed);
    if (next !== null && !Number.isFinite(next)) return setInvalid(true);
    setInvalid(false);
    if (next === (value ?? null)) return;
    void actions.setValue(tracker.id, date, next);
  }

  return (
    <li className="flex items-center gap-2 py-1.5">
      <label htmlFor={id} className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm">
          {tracker.emoji ? `${tracker.emoji} ` : ""}
          {tracker.name}
        </span>
        {goalText(tracker) ? (
          <span className="text-[11px] text-muted-foreground">
            {goalText(tracker)}
          </span>
        ) : null}
      </label>
      <Input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={text}
        aria-invalid={invalid}
        placeholder="—"
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="w-20 text-right tabular-nums"
      />
      <span className="w-12 truncate text-xs text-muted-foreground">
        {tracker.unit}
      </span>
      <span className="w-5" aria-live="polite">
        {met ? (
          <Check className="size-4 text-primary" aria-label="Goal met" />
        ) : null}
      </span>
    </li>
  );
}

/** The day page's Track tab: spending and daily numbers such as sleep. */
export function DayTrack({ date }: { date: string }) {
  const categories = useQuery(categoriesQuery);
  const expenses = useQuery(expensesQuery(date, date));
  const trackers = useQuery(trackersQuery);
  const entries = useQuery(trackerEntriesQuery(date, date));
  const [editing, setEditing] = useState<Expense | null>(null);

  const error =
    categories.error ?? expenses.error ?? trackers.error ?? entries.error;
  if (error) {
    return <p className="text-sm text-destructive">{toErrorMessage(error)}</p>;
  }
  if (!categories.data || !expenses.data || !trackers.data || !entries.data) {
    return <Skeleton className="h-64" />;
  }

  const categoryById = new Map(categories.data.map((c) => [c.id, c]));
  const total = expenses.data.reduce((sum, e) => sum + e.amount, 0);
  const active = trackers.data.filter((t) => !t.archived);
  const valueOf = new Map(entries.data.map((e) => [e.trackerId, e.value]));

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Spending" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Spending</h3>
          <span className="text-sm tabular-nums">
            {total ? formatRupees(total) : "Nothing spent"}
          </span>
        </div>
        {expenses.data.length ? (
          <ul className="flex flex-col divide-y border-y">
            {expenses.data.map((e) => {
              const c = categoryById.get(e.categoryId);
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(e)}
                    className="flex w-full items-center gap-2 py-2 text-left text-sm hover:bg-accent/50"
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
        ) : null}
        {categories.data.length ? (
          <QuickExpense date={date} categories={categories.data} />
        ) : (
          <p className="text-xs text-muted-foreground">
            Add a spending category on the Trackers page first.
          </p>
        )}
      </section>

      <section aria-label="Daily numbers" className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold">Daily numbers</h3>
        {active.length ? (
          <ul className="flex flex-col divide-y">
            {active.map((t) => (
              <TrackerRow
                // Remount when the saved value changes elsewhere.
                key={`${t.id}-${valueOf.get(t.id) ?? ""}`}
                tracker={t}
                date={date}
                value={valueOf.get(t.id)}
              />
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">
            No trackers yet. Add one on the Trackers page.
          </p>
        )}
      </section>

      <Link
        href="/trackers"
        className="text-xs text-muted-foreground hover:text-foreground hover:underline"
      >
        Months, budget and trackers →
      </Link>

      {editing ? (
        <ExpenseDialog
          key={editing.id}
          expense={editing}
          categories={categories.data}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
