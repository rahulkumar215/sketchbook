import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import {
  manifestationImageUrl,
  MAX_MANIFESTATION_IMAGES,
} from "@/lib/manifestations/server";
import { uploadJournalFileSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/manifestations/[id]/images">;

/** Adds one image at the end (one per request keeps bodies under 4.5 MB). */
export const POST = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, uploadJournalFileSchema);
  if (!parsed.ok) return parsed.response;

  const { _count } = await db().manifestation.findUniqueOrThrow({
    where: { id },
    select: { _count: { select: { images: true } } },
  });
  if (_count.images >= MAX_MANIFESTATION_IMAGES) {
    return jsonError(
      400,
      `A manifestation can have up to ${MAX_MANIFESTATION_IMAGES} images`,
    );
  }
  const last = await db().manifestationImage.aggregate({
    where: { manifestationId: id },
    _max: { position: true },
  });
  const image = await db().manifestationImage.create({
    data: {
      manifestationId: id,
      mimeType: parsed.data.mimeType,
      dataUrl: parsed.data.dataURL,
      position: (last._max.position ?? -1) + 1,
    },
    select: { id: true },
  });
  return Response.json(
    { id: image.id, url: manifestationImageUrl(image.id) },
    { status: 201 },
  );
});
