import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { updateCategorySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/expenses/categories/[id]">;

export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateCategorySchema);
  if (!parsed.ok) return parsed.response;
  const row = await db().expenseCategory.update({
    where: { id },
    data: parsed.data,
    select: { id: true, name: true, emoji: true, position: true },
  });
  return Response.json(row);
});

/** Deletes the category and its expenses (the UI confirms with a count). */
export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().expenseCategory.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
