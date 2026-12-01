import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import { reflectionSelect, toReflection } from "@/lib/reflections/server";
import { updateReflectionSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/reflections/[id]">;

export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateReflectionSchema);
  if (!parsed.ok) return parsed.response;
  const { date, repeats, tagId, ...fields } = parsed.data;
  if (tagId && !(await db().reflectionTag.count({ where: { id: tagId } }))) {
    return jsonError(400, "That tag no longer exists");
  }
  const row = await db().reflection.update({
    where: { id },
    data: {
      ...fields,
      ...(tagId ? { tagId } : {}),
      ...(date ? { date: toUtcDate(date) } : {}),
      ...(repeats ? { repeats: [...new Set(repeats)].map(toUtcDate) } : {}),
    },
    select: reflectionSelect,
  });
  return Response.json(toReflection(row));
});

/** Deletes the reflection and its photos. */
export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().reflection.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
