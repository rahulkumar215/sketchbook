import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { listTrackers, trackerSelect } from "@/lib/trackers/server";
import { createTrackerSchema } from "@/lib/validators";

/** Every tracker, paused ones included. */
export const GET = withAuth(async () => Response.json(await listTrackers()));

export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createTrackerSchema);
  if (!parsed.ok) return parsed.response;
  const last = await db().tracker.aggregate({ _max: { position: true } });
  const row = await db().tracker.create({
    data: { ...parsed.data, position: (last._max.position ?? -1) + 1 },
    select: trackerSelect,
  });
  return Response.json(row, { status: 201 });
});
