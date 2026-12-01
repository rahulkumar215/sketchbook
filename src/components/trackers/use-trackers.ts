"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { apiFetch, toErrorMessage } from "@/lib/client-api";
import { invalidateTrackers } from "@/lib/queries";
import type { Expense, Tracker, TrackerEntry } from "@/lib/types";

export type ExpenseInput = Omit<Expense, "id">;
export type TrackerInput = Pick<
  Tracker,
  "name" | "emoji" | "unit" | "goal" | "direction"
>;

/** Whether a value meets a tracker's goal; null when there's no goal. */
export function meetsGoal(tracker: Tracker, value: number): boolean | null {
  if (tracker.goal === null) return null;
  return tracker.direction === "at_least"
    ? value >= tracker.goal
    : value <= tracker.goal;
}

/** 7.5 → "7.5", 8000 → "8,000". */
export function formatValue(value: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(
    value,
  );
}

export function goalText(tracker: Tracker): string | null {
  if (tracker.goal === null) return null;
  const unit = tracker.unit ? ` ${tracker.unit}` : "";
  return `${tracker.direction === "at_least" ? "At least" : "At most"} ${formatValue(tracker.goal)}${unit}`;
}

export function useTrackerActions() {
  const queryClient = useQueryClient();

  return useMemo(() => {
    async function run<T>(
      failure: string,
      request: () => Promise<T>,
    ): Promise<T | undefined> {
      try {
        return await request();
      } catch (error) {
        toast.error(`${failure}: ${toErrorMessage(error)}`);
        return undefined;
      } finally {
        void invalidateTrackers(queryClient);
      }
    }

    return {
      addExpense: (input: ExpenseInput) =>
        run("Couldn't add the expense", () =>
          apiFetch<Expense>("/api/expenses", { method: "POST", json: input }),
        ),
      updateExpense: (id: string, input: Partial<ExpenseInput>) =>
        run("Couldn't save the expense", () =>
          apiFetch<Expense>(`/api/expenses/${id}`, {
            method: "PATCH",
            json: input,
          }),
        ),
      deleteExpense: (id: string) =>
        run("Couldn't delete the expense", () =>
          apiFetch(`/api/expenses/${id}`, { method: "DELETE" }),
        ),
      setBudget: (monthly: number | null) =>
        run("Couldn't save the budget", () =>
          apiFetch("/api/expenses/budget", {
            method: "PUT",
            json: { monthly },
          }),
        ),

      createCategory: (input: { name: string; emoji: string }) =>
        run("Couldn't add the category", () =>
          apiFetch("/api/expenses/categories", { method: "POST", json: input }),
        ),
      updateCategory: (id: string, input: { name?: string; emoji?: string }) =>
        run("Couldn't save the category", () =>
          apiFetch(`/api/expenses/categories/${id}`, {
            method: "PATCH",
            json: input,
          }),
        ),
      deleteCategory: (id: string) =>
        run("Couldn't delete the category", () =>
          apiFetch(`/api/expenses/categories/${id}`, { method: "DELETE" }),
        ),

      createTracker: (input: TrackerInput) =>
        run("Couldn't add the tracker", () =>
          apiFetch<Tracker>("/api/trackers", { method: "POST", json: input }),
        ),
      updateTracker: (
        id: string,
        input: Partial<TrackerInput & { archived: boolean }>,
      ) =>
        run("Couldn't save the tracker", () =>
          apiFetch(`/api/trackers/${id}`, { method: "PATCH", json: input }),
        ),
      deleteTracker: (id: string) =>
        run("Couldn't delete the tracker", () =>
          apiFetch(`/api/trackers/${id}`, { method: "DELETE" }),
        ),

      /** Sets a day's value (null clears it); the screen updates first. */
      setValue: async (
        trackerId: string,
        date: string,
        value: number | null,
      ) => {
        const key = ["trackers", "entries"];
        await queryClient.cancelQueries({ queryKey: key });
        queryClient.setQueriesData<TrackerEntry[]>({ queryKey: key }, (old) => {
          if (!old) return old;
          const rest = old.filter(
            (e) => !(e.trackerId === trackerId && e.date === date),
          );
          return value === null ? rest : [...rest, { trackerId, date, value }];
        });
        return run("Couldn't save the value", () =>
          apiFetch(`/api/trackers/${trackerId}/entries/${date}`, {
            method: "PUT",
            json: { value },
          }),
        );
      },
    };
  }, [queryClient]);
}
