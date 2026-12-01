import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import { moveTasksSchema } from "@/lib/validators";

/**
 * Moves unfinished one-off tasks to another day: "move unfinished to
 * tomorrow", or overdue tasks to today. Repeating and done tasks are left
 * alone, whatever ids are sent.
 */
export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, moveTasksSchema);
  if (!parsed.ok) return parsed.response;
  const { taskIds, to } = parsed.data;

  const { count } = await db().task.updateMany({
    where: {
      id: { in: taskIds },
      date: { not: null },
      archived: false,
      checks: { none: { status: "done" } },
    },
    data: { date: toUtcDate(to) },
  });
  return Response.json({ moved: count });
});
