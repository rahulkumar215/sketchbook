import { db } from "@/lib/db";
import { toIso } from "@/lib/journal/period";
import type { Expense, ExpenseCategory, Tracker } from "@/lib/types";

export const expenseSelect = {
  id: true,
  date: true,
  amount: true,
  categoryId: true,
  note: true,
} as const;

export function toExpense(row: {
  id: string;
  date: Date;
  amount: number;
  categoryId: string;
  note: string;
}): Expense {
  return { ...row, date: toIso(row.date) };
}

export async function listCategories(): Promise<ExpenseCategory[]> {
  const rows = await db().expenseCategory.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      emoji: true,
      position: true,
      _count: { select: { expenses: true } },
    },
  });
  return rows.map(({ _count, ...c }) => ({ ...c, count: _count.expenses }));
}

export const trackerSelect = {
  id: true,
  name: true,
  emoji: true,
  unit: true,
  goal: true,
  direction: true,
  position: true,
  archived: true,
} as const;

export async function listTrackers(): Promise<Tracker[]> {
  return db().tracker.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: trackerSelect,
  });
}

const BUDGET_KEY = "monthly_budget";

/** The monthly spending budget in paise, or null if none is set. */
export async function getBudget(): Promise<number | null> {
  const row = await db().appSetting.findUnique({ where: { key: BUDGET_KEY } });
  return typeof row?.value === "number" ? row.value : null;
}

export async function setBudget(paise: number | null): Promise<void> {
  if (paise === null) {
    await db().appSetting.deleteMany({ where: { key: BUDGET_KEY } });
    return;
  }
  await db().appSetting.upsert({
    where: { key: BUDGET_KEY },
    create: { key: BUDGET_KEY, value: paise },
    update: { value: paise },
  });
}
