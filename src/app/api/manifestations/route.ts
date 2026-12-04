import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import {
  manifestationSelect,
  toManifestation,
} from "@/lib/manifestations/server";
import {
  createManifestationSchema,
  manifestationFilterSchema,
} from "@/lib/validators";

/** Manifestations, nearest date first (someday last), optionally by status. */
export const GET = withAuth(async (req) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const filter = manifestationFilterSchema.safeParse(params);
  if (!filter.success) return jsonError(400, "Those filters aren't valid");
  const { status } = filter.data;

  const rows = await db().manifestation.findMany({
    where: status ? { status } : {},
    orderBy: [
      { targetDate: { sort: "asc", nulls: "last" } },
      { createdAt: "asc" },
    ],
    select: manifestationSelect,
  });
  return Response.json(rows.map(toManifestation));
});

export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createManifestationSchema);
  if (!parsed.ok) return parsed.response;
  const { targetDate, ...fields } = parsed.data;
  const row = await db().manifestation.create({
    data: {
      ...fields,
      targetDate: targetDate ? toUtcDate(targetDate) : null,
    },
    select: manifestationSelect,
  });
  return Response.json(toManifestation(row), { status: 201 });
});
