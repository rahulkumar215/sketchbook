import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import { expenseSelect, toExpense } from "@/lib/trackers/server";
import { updateExpenseSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/expenses/[id]">;

export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateExpenseSchema);
  if (!parsed.ok) return parsed.response;
  const { date, ...fields } = parsed.data;
  if (
    fields.categoryId &&
    !(await db().expenseCategory.count({ where: { id: fields.categoryId } }))
  ) {
    return jsonError(400, "That category no longer exists");
  }
  const row = await db().expense.update({
    where: { id },
    data: { ...fields, ...(date ? { date: toUtcDate(date) } : {}) },
    select: expenseSelect,
  });
  return Response.json(toExpense(row));
});

export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().expense.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
