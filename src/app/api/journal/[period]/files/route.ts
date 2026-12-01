import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { parsePeriod, toUtcDate } from "@/lib/journal/period";
import { uploadJournalFileSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/journal/[period]/files">;

/**
 * Stores one image pasted into a journal page and returns the URL the editor
 * shows it from. One image per request keeps each body under Vercel's 4.5 MB.
 * The page row is created if this is the first thing on it.
 */
export const POST = withAuth(async (req, ctx: Ctx) => {
  const period = parsePeriod((await ctx.params).period);
  if (!period) return jsonError(404, "Not a valid day, week or month");
  const parsed = await parseBody(req, uploadJournalFileSchema);
  if (!parsed.ok) return parsed.response;

  const prisma = db();
  const periodStart = toUtcDate(period.start);
  const page = await prisma.journalPage.upsert({
    where: { kind_periodStart: { kind: period.kind, periodStart } },
    create: { kind: period.kind, periodStart },
    update: {},
    select: { id: true },
  });
  const file = await prisma.journalFile.create({
    data: {
      pageId: page.id,
      mimeType: parsed.data.mimeType,
      dataUrl: parsed.data.dataURL,
    },
    select: { id: true },
  });
  return Response.json({ url: `/api/journal-files/${file.id}` });
});
