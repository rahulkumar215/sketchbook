import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { listLists } from "@/lib/planner/server";
import { createListSchema, reorderListsSchema } from "@/lib/validators";

export const GET = withAuth(async () => Response.json(await listLists()));

/** A new section goes at the end. */
export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createListSchema);
  if (!parsed.ok) return parsed.response;
  const last = await db().taskList.aggregate({ _max: { position: true } });
  const list = await db().taskList.create({
    data: { name: parsed.data.name, position: (last._max.position ?? -1) + 1 },
    select: { id: true, name: true, position: true },
  });
  return Response.json(list, { status: 201 });
});

/** Saves the order of every section. */
export const PUT = withAuth(async (req) => {
  const parsed = await parseBody(req, reorderListsSchema);
  if (!parsed.ok) return parsed.response;
  const { ids } = parsed.data;
  const existing = await db().taskList.findMany({ select: { id: true } });
  const known = new Set(existing.map((l) => l.id));
  if (
    new Set(ids).size !== ids.length ||
    ids.length !== known.size ||
    !ids.every((id) => known.has(id))
  ) {
    return jsonError(400, "Send every section exactly once");
  }
  await db().$transaction(
    ids.map((id, position) =>
      db().taskList.update({ where: { id }, data: { position } }),
    ),
  );
  return Response.json(await listLists());
});
