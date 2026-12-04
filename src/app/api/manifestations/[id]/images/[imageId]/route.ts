import { withAuth } from "@/lib/api";
import { db } from "@/lib/db";

type Ctx = RouteContext<"/api/manifestations/[id]/images/[imageId]">;

export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id, imageId } = await ctx.params;
  // deleteMany so an image from another manifestation can't be removed here.
  const { count } = await db().manifestationImage.deleteMany({
    where: { id: imageId, manifestationId: id },
  });
  if (!count) return Response.json({ error: "Not found" }, { status: 404 });
  return new Response(null, { status: 204 });
});
