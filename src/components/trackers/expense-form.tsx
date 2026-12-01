"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupees, paiseToInput, parseRupees } from "@/lib/trackers/money";
import type { Expense, ExpenseCategory } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTrackerActions } from "./use-trackers";

export const categoryLabel = (c: Pick<ExpenseCategory, "emoji" | "name">) =>
  c.emoji ? `${c.emoji} ${c.name}` : c.name;

type Draft = { amount: string; categoryId: string; note: string };

function Fields({
  idPrefix,
  draft,
  setDraft,
  categories,
}: {
  idPrefix: string;
  draft: Draft;
  setDraft: (d: Draft) => void;
  categories: ExpenseCategory[];
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <div className="flex w-32 shrink-0 flex-col gap-1">
          <Label htmlFor={`${idPrefix}-amount`} className="text-xs">
            Amount
          </Label>
          <div className="relative">
            <span
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground"
              aria-hidden
            >
              ₹
            </span>
            <Input
              id={`${idPrefix}-amount`}
              inputMode="decimal"
              autoComplete="off"
              value={draft.amount}
              placeholder="0"
              onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
              className="pl-6 tabular-nums"
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Label htmlFor={`${idPrefix}-note`} className="text-xs">
            Note (optional)
          </Label>
          <Input
            id={`${idPrefix}-note`}
            value={draft.note}
            maxLength={200}
            placeholder="Lunch, auto…"
            onChange={(e) => setDraft({ ...draft, note: e.target.value })}
          />
        </div>
      </div>
      <div
        role="radiogroup"
        aria-label="Category"
        className="flex flex-wrap gap-1.5"
      >
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={c.id === draft.categoryId}
            onClick={() => setDraft({ ...draft, categoryId: c.id })}
            className={cn(
              "border px-2 py-1 text-xs transition-colors hover:bg-accent",
              c.id === draft.categoryId &&
                "border-primary bg-primary text-primary-foreground hover:bg-primary",
            )}
          >
            {categoryLabel(c)}
          </button>
        ))}
      </div>
    </div>
  );
}

function problemWith(draft: Draft): string | null {
  if (parseRupees(draft.amount) === null) {
    return "Enter an amount, like 120 or 99.50";
  }
  if (!draft.categoryId) return "Pick a category";
  return null;
}

/** Quick add on a day: amount, category, note. */
export function QuickExpense({
  date,
  categories,
}: {
  date: string;
  categories: ExpenseCategory[];
}) {
  const actions = useTrackerActions();
  const [draft, setDraft] = useState<Draft>({
    amount: "",
    categoryId: categories[0]?.id ?? "",
    note: "",
  });
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = problemWith(draft);
    setError(problem);
    if (problem) return;
    // Clear straight away so the next one can be typed; restore on failure.
    const sent = draft;
    setDraft({ ...draft, amount: "", note: "" });
    const saved = await actions.addExpense({
      date,
      amount: parseRupees(sent.amount)!,
      categoryId: sent.categoryId,
      note: sent.note.trim(),
    });
    if (!saved) setDraft(sent);
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Add spending"
      className="flex flex-col gap-3 border p-3"
    >
      <Fields
        idPrefix="spend"
        draft={draft}
        setDraft={setDraft}
        categories={categories}
      />
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="sm" className="self-end">
        Add
      </Button>
    </form>
  );
}

export function ExpenseDialog({
  expense,
  categories,
  onClose,
}: {
  expense: Expense;
  categories: ExpenseCategory[];
  onClose: () => void;
}) {
  const actions = useTrackerActions();
  const [draft, setDraft] = useState<Draft>({
    amount: paiseToInput(expense.amount),
    categoryId: expense.categoryId,
    note: expense.note,
  });
  const [date, setDate] = useState(expense.date);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    const problem = problemWith(draft);
    setError(problem);
    if (problem) return;
    const saved = await actions.updateExpense(expense.id, {
      date,
      amount: parseRupees(draft.amount)!,
      categoryId: draft.categoryId,
      note: draft.note.trim(),
    });
    if (saved) onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <form onSubmit={save} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Edit spending</DialogTitle>
            <DialogDescription>
              {formatRupees(expense.amount)}
              {expense.note ? ` · ${expense.note}` : ""}
            </DialogDescription>
          </DialogHeader>
          <Fields
            idPrefix="edit-spend"
            draft={draft}
            setDraft={setDraft}
            categories={categories}
          />
          <div className="flex flex-col gap-1">
            <Label htmlFor="edit-spend-date" className="text-xs">
              Day
            </Label>
            <Input
              id="edit-spend-date"
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="w-fit"
            />
          </div>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter className="flex-row justify-between sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              onClick={async () => {
                await actions.deleteExpense(expense.id);
                onClose();
              }}
            >
              Delete
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
