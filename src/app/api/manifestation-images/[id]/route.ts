import { z } from "zod";
import { jsonError, withAuth } from "@/lib/api";
import { imageResponse } from "@/lib/data-url";
import { db } from "@/lib/db";

type Ctx = RouteContext<"/api/manifestation-images/[id]">;

/** A manifestation's image, as real bytes for a plain <img>. */
export const GET = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError(404, "Not found");
  const image = await db().manifestationImage.findUniqueOrThrow({
    where: { id },
    select: { dataUrl: true, mimeType: true },
  });
  return imageResponse(image.dataUrl, image.mimeType);
});
