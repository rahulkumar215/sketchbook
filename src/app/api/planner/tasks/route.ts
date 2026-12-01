import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { scheduleData, taskSelect, toTask } from "@/lib/planner/server";
import { createTaskSchema } from "@/lib/validators";

/** Every repeating task, paused ones included: the "Repeating" page. */
export const GET = withAuth(async () => {
  const rows = await db().task.findMany({
    where: { repeatKind: { not: null } },
    orderBy: [{ archived: "asc" }, { createdAt: "asc" }],
    select: taskSelect,
  });
  return Response.json(rows.map(toTask));
});

export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createTaskSchema);
  if (!parsed.ok) return parsed.response;
  const { listId, title, notes, time, date, repeat } = parsed.data;

  const list = await db().taskList.findUnique({ where: { id: listId } });
  if (!list) return jsonError(400, "That section no longer exists");

  const row = await db().task.create({
    data: { listId, title, notes, time, ...scheduleData({ date, repeat }) },
    select: taskSelect,
  });
  return Response.json(toTask(row), { status: 201 });
});
