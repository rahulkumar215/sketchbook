import { jsonError, parseBody, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import { toUtcDate } from "@/lib/journal/period";
import { dayParam } from "@/lib/planner/server";
import type { DayRating } from "@/lib/types";
import { rateDaySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/planner/ratings/[date]">;

const select = { productivity: true, mood: true, health: true } as const;

/**
 * Sets some of a day's scores (null clears one). A day with no scores left
 * has its row removed, so unrated days take no space.
 */
export const PUT = withAuth(async (req, ctx: Ctx) => {
  const iso = dayParam((await ctx.params).date);
  if (!iso) return jsonError(404, "Not a valid day");
  const parsed = await parseBody(req, rateDaySchema);
  if (!parsed.ok) return parsed.response;

  const date = toUtcDate(iso);
  const rating: DayRating = await db().$transaction(async (tx) => {
    const saved = await tx.dayRating.upsert({
      where: { date },
      create: { date, ...parsed.data },
      update: parsed.data,
      select,
    });
    if (!saved.productivity && !saved.mood && !saved.health) {
      await tx.dayRating.delete({ where: { date } });
    }
    return saved;
  });
  return Response.json(rating);
});
