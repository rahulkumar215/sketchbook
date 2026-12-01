import { jsonError, withAuth } from "@/lib/api";
import { addDays } from "@/lib/journal/period";
import { daySignals } from "@/lib/planner/server";
import { dateRangeSchema } from "@/lib/validators";

/** A month view spans at most 6 weeks; leave a little room. */
const MAX_RANGE_DAYS = 62;

/** Tasks done/total and ratings per day, `from` to `to` inclusive. */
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
  return Response.json(await daySignals(from, to));
});
