import { jsonError, withAuth } from "@/lib/api";
import type { ActivityDay } from "@/lib/activity";
import { db } from "@/lib/db";
import { addDays, toIso, toUtcDate } from "@/lib/journal/period";
import { dateRangeSchema } from "@/lib/validators";

/** A year view plus the partial weeks at either end. */
const MAX_RANGE_DAYS = 380;

/** Days with any activity between `from` and `to`, inclusive. */
export const GET = withAuth(async (req) => {
  const params = new URL(req.url).searchParams;
  const range = dateRangeSchema.safeParse({
    from: params.get("from"),
    to: params.get("to"),
  });
  if (!range.success) {
    return jsonError(400, "Give a from and to date, like 2026-12-01");
  }
  const { from, to } = range.data;
  if (to > addDays(from, MAX_RANGE_DAYS)) {
    return jsonError(400, `Ask for at most ${MAX_RANGE_DAYS} days at a time`);
  }
  const rows = await db().activityDay.findMany({
    where: {
      date: { gte: toUtcDate(from), lte: toUtcDate(to) },
      kinds: { gt: 0 },
    },
    orderBy: { date: "asc" },
    select: { date: true, kinds: true },
  });
  const days: ActivityDay[] = rows.map((r) => ({
    date: toIso(r.date),
    kinds: r.kinds,
  }));
  return Response.json(days);
});
