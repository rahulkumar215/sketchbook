import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import {
  dayParam,
  timeEntriesOn,
  timeEntrySelect,
  toTimeEntry,
} from "@/lib/planner/server";
import { createTimeEntrySchema } from "@/lib/validators";

/** A day's time entries: `?date=2026-12-01`. */
export const GET = withAuth(async (req) => {
  const iso = dayParam(new URL(req.url).searchParams.get("date") ?? "");
  if (!iso) return jsonError(400, "Give a day, like ?date=2026-12-01");
  return Response.json(await timeEntriesOn(iso));
});

export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createTimeEntrySchema);
  if (!parsed.ok) return parsed.response;
  const { date, taskId, ...fields } = parsed.data;
  if (taskId && !(await db().task.count({ where: { id: taskId } }))) {
    return jsonError(400, "That task no longer exists");
  }
  const row = await db().timeEntry.create({
    data: { ...fields, date: toUtcDate(date), taskId },
    select: timeEntrySelect,
  });
  return Response.json(toTimeEntry(row), { status: 201 });
});
