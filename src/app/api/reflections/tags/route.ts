import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { listTags } from "@/lib/reflections/server";
import { createReflectionTagSchema } from "@/lib/validators";

/** Every tag, in order, with how many reflections use each. */
export const GET = withAuth(async () => Response.json(await listTags()));

export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createReflectionTagSchema);
  if (!parsed.ok) return parsed.response;
  const last = await db().reflectionTag.aggregate({ _max: { position: true } });
  const tag = await db().reflectionTag.create({
    data: { ...parsed.data, position: (last._max.position ?? -1) + 1 },
    select: { id: true, name: true, emoji: true, kind: true, position: true },
  });
  return Response.json({ ...tag, count: 0 }, { status: 201 });
});
