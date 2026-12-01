import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { updateReflectionTagSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/reflections/tags/[id]">;

export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateReflectionTagSchema);
  if (!parsed.ok) return parsed.response;
  const tag = await db().reflectionTag.update({
    where: { id },
    data: parsed.data,
    select: { id: true, name: true, emoji: true, kind: true, position: true },
  });
  return Response.json(tag);
});

/** Deletes the tag and every reflection under it (the UI confirms first). */
export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().reflectionTag.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
