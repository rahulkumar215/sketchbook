import { z } from "zod";
import { jsonError, withAuth } from "@/lib/api";
import { imageResponse } from "@/lib/data-url";
import { db } from "@/lib/db";

type Ctx = RouteContext<"/api/journal-files/[id]">;

/** An image from a journal page, as real bytes for a plain <img>. */
export const GET = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError(404, "Not found");
  const file = await db().journalFile.findUniqueOrThrow({
    where: { id },
    select: { dataUrl: true, mimeType: true },
  });
  return imageResponse(file.dataUrl, file.mimeType);
});
