import { jsonError, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { addDays, toIso, toUtcDate } from "@/lib/journal/period";
import type { TrackerEntry } from "@/lib/types";
import { dateRangeSchema } from "@/lib/validators";

const MAX_RANGE_DAYS = 380;

/** Every tracker's values from `from` to `to`. */
export const GET = withAuth(async (req) => {
  const params = new URL(req.url).searchParams;
  const range = dateRangeSchema.safeParse({
    from: params.get("from"),
    to: params.get("to"),
  });
  if (!range.success) return jsonError(400, "Give a from and to date");
  const { from, to } = range.data;
  if (to > addDays(from, MAX_RANGE_DAYS)) {
    return jsonError(400, `Ask for at most ${MAX_RANGE_DAYS} days at a time`);
  }
  const rows = await db().trackerEntry.findMany({
    where: { date: { gte: toUtcDate(from), lte: toUtcDate(to) } },
    orderBy: { date: "asc" },
    select: { trackerId: true, date: true, value: true },
  });
  const entries: TrackerEntry[] = rows.map((r) => ({
    ...r,
    date: toIso(r.date),
  }));
  return Response.json(entries);
});
