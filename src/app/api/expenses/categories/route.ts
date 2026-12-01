import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { listCategories } from "@/lib/trackers/server";
import { createCategorySchema } from "@/lib/validators";

/** Every category, in order, with how many expenses use each. */
export const GET = withAuth(async () => Response.json(await listCategories()));

export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createCategorySchema);
  if (!parsed.ok) return parsed.response;
  const last = await db().expenseCategory.aggregate({
    _max: { position: true },
  });
  const row = await db().expenseCategory.create({
    data: { ...parsed.data, position: (last._max.position ?? -1) + 1 },
    select: { id: true, name: true, emoji: true, position: true },
  });
  return Response.json({ ...row, count: 0 }, { status: 201 });
});
