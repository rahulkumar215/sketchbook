import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import {
  MAX_REFLECTION_IMAGES,
  reflectionImageUrl,
} from "@/lib/reflections/server";
import { uploadJournalFileSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/reflections/[id]/images">;

/** Adds one photo (one per request keeps bodies under Vercel's 4.5 MB). */
export const POST = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, uploadJournalFileSchema);
  if (!parsed.ok) return parsed.response;

  const reflection = await db().reflection.findUniqueOrThrow({
    where: { id },
    select: { _count: { select: { images: true } } },
  });
  if (reflection._count.images >= MAX_REFLECTION_IMAGES) {
    return jsonError(
      400,
      `A reflection can have up to ${MAX_REFLECTION_IMAGES} photos`,
    );
  }
  const image = await db().reflectionImage.create({
    data: {
      reflectionId: id,
      mimeType: parsed.data.mimeType,
      dataUrl: parsed.data.dataURL,
    },
    select: { id: true },
  });
  return Response.json(
    { id: image.id, url: reflectionImageUrl(image.id) },
    { status: 201 },
  );
});
