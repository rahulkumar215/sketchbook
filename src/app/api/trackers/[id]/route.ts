import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { trackerSelect } from "@/lib/trackers/server";
import { updateTrackerSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/trackers/[id]">;

export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateTrackerSchema);
  if (!parsed.ok) return parsed.response;
  const row = await db().tracker.update({
    where: { id },
    data: parsed.data,
    select: trackerSelect,
  });
  return Response.json(row);
});

/** Deletes the tracker and everything logged in it. */
export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().tracker.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
