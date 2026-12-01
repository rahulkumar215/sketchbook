import { jsonError, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { keyFor, parsePeriod, periodTitle, toIso } from "@/lib/journal/period";
import type { BoardMention } from "@/lib/types";

type Ctx = RouteContext<"/api/drawings/[id]/mentions">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Journal pages with a board card for this drawing, newest first. */
export const GET = withAuth(async (_req, ctx: Ctx) => {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return jsonError(404, "Drawing not found");
  const rows = await db().$queryRaw<
    { kind: "day" | "week" | "month"; period_start: Date }[]
  >`
    SELECT kind, period_start FROM journal_pages
    WHERE jsonb_path_exists(
      content,
      '$.** ? (@.type == "board" && @.props.drawingId == $id)',
      jsonb_build_object('id', ${id}::text)
    )
    ORDER BY period_start DESC, kind
    LIMIT 100`;
  const mentions: BoardMention[] = rows.map((row) => {
    const key = keyFor(row.kind, toIso(row.period_start));
    const period = parsePeriod(key);
    return { key, title: period ? periodTitle(period) : key };
  });
  return Response.json(mentions);
});
