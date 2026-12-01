import { jsonError, withAuth } from "@/lib/api";
import { dayParam, plannerDay } from "@/lib/planner/server";

type Ctx = RouteContext<"/api/planner/day/[date]">;

/**
 * Sections and the tasks planned for one day, with each task's tick.
 * `?overdue=1` also returns unfinished one-off tasks from earlier days.
 */
export const GET = withAuth(async (req, ctx: Ctx) => {
  const iso = dayParam((await ctx.params).date);
  if (!iso) return jsonError(404, "Not a valid day");
  const withOverdue = new URL(req.url).searchParams.get("overdue") === "1";
  return Response.json(await plannerDay(iso, withOverdue));
});
