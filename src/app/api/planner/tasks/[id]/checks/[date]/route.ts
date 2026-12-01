import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import { dayParam } from "@/lib/planner/server";
import { taskCheckSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/planner/tasks/[id]/checks/[date]">;

/** Tick a task done, skip it, or clear it (status null) for one day. */
export const PUT = withAuth(async (req, ctx: Ctx) => {
  const params = await ctx.params;
  const iso = dayParam(params.date);
  if (!iso) return jsonError(404, "Not a valid day");
  const parsed = await parseBody(req, taskCheckSchema);
  if (!parsed.ok) return parsed.response;

  const taskId = params.id;
  const date = toUtcDate(iso);
  const { status } = parsed.data;
  const task = await db().task.findUnique({
    where: { id: taskId },
    select: { id: true },
  });
  if (!task) return jsonError(404, "Not found");

  if (status === null) {
    await db().taskCheck.deleteMany({ where: { taskId, date } });
  } else {
    await db().taskCheck.upsert({
      where: { taskId_date: { taskId, date } },
      create: { taskId, date, status },
      update: { status },
    });
  }
  return Response.json({ status });
});
