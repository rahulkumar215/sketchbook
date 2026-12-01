import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { templateSelect } from "@/lib/journal/templates";
import type { JournalTemplate } from "@/lib/types";
import { updateTemplateSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/templates/[id]">;

/** Renames a template or changes which pages it is offered on. */
export const PATCH = withAuth(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const parsed = await parseBody(req, updateTemplateSchema);
  if (!parsed.ok) return parsed.response;
  const row = await db().journalTemplate.update({
    where: { id },
    data: parsed.data,
    select: templateSelect,
  });
  return Response.json(row as JournalTemplate);
});

export const DELETE = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  await db().journalTemplate.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
