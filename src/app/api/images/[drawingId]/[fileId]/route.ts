import { z } from "zod";
import { jsonError, withAuth } from "@/lib/api";
import { imageResponse } from "@/lib/data-url";
import { db } from "@/lib/db";

type Ctx = RouteContext<"/api/images/[drawingId]/[fileId]">;

/**
 * One image as real bytes, so the gallery can use plain <img> tags (lazy
 * loading, browser caching).
 */
export const GET = withAuth(async (_req, ctx: Ctx) => {
  const { drawingId, fileId } = await ctx.params;
  if (!z.uuid().safeParse(drawingId).success) {
    return jsonError(404, "Not found");
  }
  const file = await db().drawingFile.findUniqueOrThrow({
    where: { drawingId_id: { drawingId, id: fileId } },
    select: { dataUrl: true, mimeType: true },
  });
  return imageResponse(file.dataUrl, file.mimeType);
});
