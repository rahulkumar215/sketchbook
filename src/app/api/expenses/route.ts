import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { addDays, toUtcDate } from "@/lib/journal/period";
import { expenseSelect, toExpense } from "@/lib/trackers/server";
import { createExpenseSchema, dateRangeSchema } from "@/lib/validators";

const MAX_RANGE_DAYS = 380;

/** Expenses from `from` to `to`, oldest first. */
export const GET = withAuth(async (req) => {
  const params = new URL(req.url).searchParams;
  const range = dateRangeSchema.safeParse({
    from: params.get("from"),
    to: params.get("to"),
  });
  if (!range.success) return jsonError(400, "Give a from and to date");
  const { from, to } = range.data;
  if (to > addDays(from, MAX_RANGE_DAYS)) {
    return jsonError(400, `Ask for at most ${MAX_RANGE_DAYS} days at a time`);
  }
  const rows = await db().expense.findMany({
    where: { date: { gte: toUtcDate(from), lte: toUtcDate(to) } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    select: expenseSelect,
  });
  return Response.json(rows.map(toExpense));
});

export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createExpenseSchema);
  if (!parsed.ok) return parsed.response;
  const { date, ...fields } = parsed.data;
  if (
    !(await db().expenseCategory.count({ where: { id: fields.categoryId } }))
  ) {
    return jsonError(400, "That category no longer exists");
  }
  const row = await db().expense.create({
    data: { ...fields, date: toUtcDate(date) },
    select: expenseSelect,
  });
  return Response.json(toExpense(row), { status: 201 });
});
