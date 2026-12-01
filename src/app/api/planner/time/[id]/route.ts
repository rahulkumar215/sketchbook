import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import { timeEntrySelect, toTimeEntry } from "@/lib/planner/server";
import { updateTimeEntrySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/planner/time/[id]">;

/** Changes some fields; start and end are checked against the saved ones. */
export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateTimeEntrySchema);
  if (!parsed.ok) return parsed.response;
  const { date, ...fields } = parsed.data;

  const current = await db().timeEntry.findUniqueOrThrow({
    where: { id },
    select: { start: true, end: true },
  });
  if ((fields.end ?? current.end) <= (fields.start ?? current.start)) {
    return jsonError(400, "The end time must be after the start");
  }
  if (
    fields.taskId &&
    !(await db().task.count({ where: { id: fields.taskId } }))
  ) {
    return jsonError(400, "That task no longer exists");
  }
  const row = await db().timeEntry.update({
    where: { id },
    data: { ...fields, ...(date ? { date: toUtcDate(date) } : {}) },
    select: timeEntrySelect,
  });
  return Response.json(toTimeEntry(row));
});

export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().timeEntry.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
