import { jsonError, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import { reflectionSelect, toReflection } from "@/lib/reflections/server";
import { isoDate } from "@/lib/validators";

/**
 * One good thing or gratitude from before `before`, picked at random, so
 * Today can bring back something worth remembering. null if there is none.
 */
export const GET = withAuth(async (req) => {
  const before = isoDate.safeParse(new URL(req.url).searchParams.get("before"));
  if (!before.success)
    return jsonError(400, "Give a day, like ?before=2026-12-01");
  const where = {
    date: { lt: toUtcDate(before.data) },
    tag: { kind: { in: ["good", "gratitude"] as ("good" | "gratitude")[] } },
  };
  const count = await db().reflection.count({ where });
  if (!count) return Response.json(null);
  const [row] = await db().reflection.findMany({
    where,
    orderBy: { id: "asc" },
    skip: Math.floor(Math.random() * count),
    take: 1,
    select: reflectionSelect,
  });
  return Response.json(row ? toReflection(row) : null);
});
