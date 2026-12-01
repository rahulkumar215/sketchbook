import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { cleanUpJournalFiles } from "@/lib/journal/files";
import { parsePeriod, toUtcDate } from "@/lib/journal/period";
import type { JournalDoc } from "@/lib/types";
import { saveJournalSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/journal/[period]">;

/** One journal page. A period nobody has written in yet comes back empty. */
export const GET = withAuth(async (_req, ctx: Ctx) => {
  const period = parsePeriod((await ctx.params).period);
  if (!period) return jsonError(404, "Not a valid day, week or month");

  const page = await db().journalPage.findUnique({
    where: {
      kind_periodStart: {
        kind: period.kind,
        periodStart: toUtcDate(period.start),
      },
    },
    select: { content: true, updatedAt: true },
  });
  const body: JournalDoc = {
    key: period.key,
    content: Array.isArray(page?.content) ? page.content : [],
    updatedAt: page?.updatedAt.toISOString() ?? null,
  };
  return Response.json(body);
});

/**
 * Saves the whole document; the first save creates the page. Image cleanup
 * runs in the same transaction, so it only ever sees saved content.
 */
export const PUT = withAuth(async (req, ctx: Ctx) => {
  const period = parsePeriod((await ctx.params).period);
  if (!period) return jsonError(404, "Not a valid day, week or month");
  const parsed = await parseBody(req, saveJournalSchema);
  if (!parsed.ok) return parsed.response;

  const periodStart = toUtcDate(period.start);
  const { content } = parsed.data;
  const page = await db().$transaction(async (tx) => {
    const saved = await tx.journalPage.upsert({
      where: { kind_periodStart: { kind: period.kind, periodStart } },
      create: { kind: period.kind, periodStart, content },
      update: { content },
      select: { id: true, updatedAt: true },
    });
    await cleanUpJournalFiles(tx, saved.id, content);
    return saved;
  });
  return Response.json({ updatedAt: page.updatedAt.toISOString() });
});
