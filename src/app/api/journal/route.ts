import { jsonError, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import {
  addDays,
  parsePeriod,
  toIso,
  toUtcDate,
  weekKey,
} from "@/lib/journal/period";
import { isEmptySummary, summarize } from "@/lib/journal/summary";
import type { JournalCard } from "@/lib/types";

/** A month view spans at most 6 weeks; leave a little room. */
const MAX_RANGE_DAYS = 62;

/**
 * Cards for every day page, and every week page starting, between `from` and
 * `to` (inclusive, "YYYY-MM-DD"). Empty pages are left out.
 */
export const GET = withAuth(async (req) => {
  const params = new URL(req.url).searchParams;
  const from = parsePeriod(params.get("from") ?? "");
  const to = parsePeriod(params.get("to") ?? "");
  if (from?.kind !== "day" || to?.kind !== "day" || to.start < from.start) {
    return jsonError(400, "Give a from and to date, like 2026-12-01");
  }
  if (to.start > addDays(from.start, MAX_RANGE_DAYS)) {
    return jsonError(400, `Ask for at most ${MAX_RANGE_DAYS} days at a time`);
  }

  const pages = await db().journalPage.findMany({
    where: {
      kind: { in: ["day", "week"] },
      periodStart: { gte: toUtcDate(from.start), lte: toUtcDate(to.start) },
    },
    select: { kind: true, periodStart: true, content: true, updatedAt: true },
  });

  const cards: JournalCard[] = [];
  for (const page of pages) {
    const summary = summarize(page.content);
    if (isEmptySummary(summary)) continue;
    const start = toIso(page.periodStart);
    cards.push({
      key: page.kind === "week" ? weekKey(start) : start,
      kind: page.kind === "week" ? "week" : "day",
      ...summary,
      updatedAt: page.updatedAt.toISOString(),
    });
  }
  return Response.json(cards);
});
