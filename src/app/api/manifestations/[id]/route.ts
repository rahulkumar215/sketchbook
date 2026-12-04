import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import {
  manifestationSelect,
  toManifestation,
} from "@/lib/manifestations/server";
import { updateManifestationSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/manifestations/[id]">;

const dateOrNull = (iso: string | null) => (iso ? toUtcDate(iso) : null);

export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateManifestationSchema);
  if (!parsed.ok) return parsed.response;
  const { targetDate, achievedAt, imageOrder, ...fields } = parsed.data;

  const row = await db().$transaction(async (tx) => {
    // updateMany per image so ids from another manifestation are ignored.
    for (const [position, imageId] of (imageOrder ?? []).entries()) {
      await tx.manifestationImage.updateMany({
        where: { id: imageId, manifestationId: id },
        data: { position },
      });
    }
    return tx.manifestation.update({
      where: { id },
      data: {
        ...fields,
        ...(targetDate !== undefined
          ? { targetDate: dateOrNull(targetDate) }
          : {}),
        ...(achievedAt !== undefined
          ? { achievedAt: dateOrNull(achievedAt) }
          : {}),
        // Back on the board: it is no longer achieved.
        ...(fields.status === "active" ? { achievedAt: null } : {}),
      },
      select: manifestationSelect,
    });
  });
  return Response.json(toManifestation(row));
});

/** Deletes the manifestation and its images. */
export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().manifestation.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
