import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { scheduleData, taskSelect, toTask } from "@/lib/planner/server";
import { updateTaskSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/planner/tasks/[id]">;

/** Edit a task. Giving it a day makes it one-off; a rule makes it repeat. */
export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateTaskSchema);
  if (!parsed.ok) return parsed.response;
  const { date, repeat, ...rest } = parsed.data;

  if (rest.listId) {
    const list = await db().taskList.findUnique({ where: { id: rest.listId } });
    if (!list) return jsonError(400, "That section no longer exists");
  }
  const row = await db().task.update({
    where: { id },
    data: { ...rest, ...scheduleData({ date, repeat }) },
    select: taskSelect,
  });
  return Response.json(toTask(row));
});

export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().task.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
