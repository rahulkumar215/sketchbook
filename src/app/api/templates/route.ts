import type { Prisma } from "@/generated/prisma/client";
import { parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { cleanTemplate, templateSelect } from "@/lib/journal/templates";
import type { JournalTemplate } from "@/lib/types";
import { createTemplateSchema } from "@/lib/validators";

/** Every template, by name. */
export const GET = withAuth(async () => {
  const rows = await db().journalTemplate.findMany({
    orderBy: { name: "asc" },
    select: templateSelect,
  });
  return Response.json(rows as JournalTemplate[]);
});

/** Saves a page's blocks as a template (images and block ids removed). */
export const POST = withAuth(async (req) => {
  const parsed = await parseBody(req, createTemplateSchema);
  if (!parsed.ok) return parsed.response;
  const { content, ...fields } = parsed.data;
  const row = await db().journalTemplate.create({
    data: {
      ...fields,
      content: cleanTemplate(content) as Prisma.InputJsonValue,
    },
    select: templateSelect,
  });
  return Response.json(row as JournalTemplate, { status: 201 });
});
