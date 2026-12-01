import { withAuth } from "@/lib/api";
import { db } from "@/lib/db";

type Ctx = RouteContext<"/api/reflections/[id]/images/[imageId]">;

export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id, imageId } = await ctx.params;
  // deleteMany so a photo from another reflection can't be removed here.
  const { count } = await db().reflectionImage.deleteMany({
    where: { id: imageId, reflectionId: id },
  });
  if (!count) return Response.json({ error: "Not found" }, { status: 404 });
  return new Response(null, { status: 204 });
});
