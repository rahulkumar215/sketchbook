import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { updateListSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/planner/lists/[id]">;

export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateListSchema);
  if (!parsed.ok) return parsed.response;
  const list = await db().taskList.update({
    where: { id },
    data: { name: parsed.data.name },
    select: { id: true, name: true, position: true },
  });
  return Response.json(list);
});

/**
 * Deletes a section and every task in it, ticks included (the tasks cascade).
 * The browser asks first and says how many tasks go with it.
 */
export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().taskList.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
