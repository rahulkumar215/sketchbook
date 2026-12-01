import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import { dayParam } from "@/lib/planner/server";
import { trackerValueSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/trackers/[id]/entries/[date]">;

/** Sets a tracker's value for a day; null clears it. */
export const PUT = withAuth(async (req, ctx: Ctx) => {
  const { id, date } = await ctx.params;
  const iso = dayParam(date);
  if (!iso) return jsonError(404, "Not a valid day");
  const parsed = await parseBody(req, trackerValueSchema);
  if (!parsed.ok) return parsed.response;
  await db().tracker.findUniqueOrThrow({ where: { id }, select: { id: true } });

  const key = { trackerId: id, date: toUtcDate(iso) };
  const { value } = parsed.data;
  if (value === null) {
    await db().trackerEntry.deleteMany({ where: key });
  } else {
    await db().trackerEntry.upsert({
      where: { trackerId_date: key },
      create: { ...key, value },
      update: { value },
    });
  }
  return Response.json({ trackerId: id, date: iso, value });
});
