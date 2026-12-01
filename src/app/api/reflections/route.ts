import type { Prisma } from "@/generated/prisma/client";
import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import { reflectionSelect, toReflection } from "@/lib/reflections/server";
import {
  createReflectionSchema,
  reflectionFilterSchema,
} from "@/lib/validators";

const MAX_LISTED = 1000;

/**
 * Reflections, newest first. Filter by `date`, `from`/`to`, `tag`, a search
 * `q` over the text, or `lessons=1` for mistakes with a lesson written down.
 */
export const GET = withAuth(async (req) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const filter = reflectionFilterSchema.safeParse(params);
  if (!filter.success) return jsonError(400, "Those filters aren't valid");
  const { date, from, to, tag, q, lessons } = filter.data;

  const where: Prisma.ReflectionWhereInput = {};
  if (date) where.date = toUtcDate(date);
  else if (from || to) {
    where.date = {
      ...(from ? { gte: toUtcDate(from) } : {}),
      ...(to ? { lte: toUtcDate(to) } : {}),
    };
  }
  if (tag) where.tagId = tag;
  if (q) {
    where.OR = (["title", "note", "why", "learned", "nextTime"] as const).map(
      (field) => ({
        [field]: { contains: q, mode: "insensitive" },
      }),
    );
  }
  if (lessons) {
    where.tag = { kind: "mistake" };
    where.NOT = { learned: "", nextTime: "" };
  }

  const rows = await db().reflection.findMany({
    where,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: MAX_LISTED,
    select: reflectionSelect,
  });
  // % and _ act as wildcards in `contains`; keep only real text matches.
  const needle = q?.toLowerCase();
  const matching = needle
    ? rows.filter((r) =>
        [r.title, r.note, r.why, r.learned, r.nextTime].some((t) =>
          t.toLowerCase().includes(needle),
        ),
      )
    : rows;
  return Response.json(matching.map(toReflection));
});

export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createReflectionSchema);
  if (!parsed.ok) return parsed.response;
  const { date, repeats, tagId, ...fields } = parsed.data;
  if (!(await db().reflectionTag.count({ where: { id: tagId } }))) {
    return jsonError(400, "That tag no longer exists");
  }
  const row = await db().reflection.create({
    data: {
      ...fields,
      tagId,
      date: toUtcDate(date),
      repeats: repeats.map(toUtcDate),
    },
    select: reflectionSelect,
  });
  return Response.json(toReflection(row), { status: 201 });
});
