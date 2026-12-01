import { z } from "zod";
import { jsonError, withAuth } from "@/lib/api";
import { db } from "@/lib/db";
import {
  keyFor,
  periodTitle,
  parsePeriod,
  shortLabel,
  toIso,
} from "@/lib/journal/period";
import { pageText } from "@/lib/journal/summary";
import { escapeLike, snippetAround } from "@/lib/search";
import { formatRupees } from "@/lib/trackers/money";
import type { SearchHit } from "@/lib/types";

const PER_KIND = 15;
const query = z.string().trim().min(2).max(100);

const dayHref = (iso: string) => `/journal/${iso}`;

/**
 * Searches journal pages, tasks, reflections, time entries and spending
 * notes for `q` (at least 2 characters), case-insensitively. Up to 15 hits
 * of each kind, newest first.
 */
export const GET = withAuth(async (req) => {
  const parsed = query.safeParse(new URL(req.url).searchParams.get("q"));
  if (!parsed.success) return jsonError(400, "Search for at least 2 letters");
  const q = parsed.data;
  // % and _ in `contains` act as wildcards, so every hit is confirmed
  // below with a plain text match.
  const contains = { contains: q, mode: "insensitive" as const };
  const like = `%${escapeLike(q)}%`;

  const [pages, tasks, reflections, times, expenses] = await Promise.all([
    // Content is JSON, so match its text first, then confirm on the real
    // words (keys like "paragraph" would otherwise match every page).
    db().$queryRaw<
      { kind: "day" | "week" | "month"; period_start: Date; content: unknown }[]
    >`
      SELECT kind, period_start, content FROM journal_pages
      WHERE content::text ILIKE ${like}
      ORDER BY period_start DESC
      LIMIT 60`,
    db().task.findMany({
      where: { OR: [{ title: contains }, { notes: contains }] },
      orderBy: { createdAt: "desc" },
      take: PER_KIND,
      select: {
        id: true,
        title: true,
        notes: true,
        date: true,
        repeatKind: true,
      },
    }),
    db().reflection.findMany({
      where: {
        OR: (["title", "note", "why", "learned", "nextTime"] as const).map(
          (field) => ({ [field]: contains }),
        ),
      },
      orderBy: { date: "desc" },
      take: PER_KIND,
      select: {
        id: true,
        date: true,
        title: true,
        note: true,
        why: true,
        learned: true,
        nextTime: true,
        tag: { select: { name: true, emoji: true } },
      },
    }),
    db().timeEntry.findMany({
      where: { activity: contains },
      orderBy: [{ date: "desc" }, { start: "desc" }],
      take: PER_KIND,
      select: { id: true, date: true, start: true, end: true, activity: true },
    }),
    db().expense.findMany({
      where: {
        OR: [{ note: contains }, { category: { name: contains } }],
      },
      orderBy: { date: "desc" },
      take: PER_KIND,
      select: {
        id: true,
        date: true,
        amount: true,
        note: true,
        category: { select: { name: true, emoji: true } },
      },
    }),
  ]);

  const hits: SearchHit[] = [];
  const needle = q.toLowerCase();
  const has = (...texts: (string | null | undefined)[]) =>
    texts.some((t) => t?.toLowerCase().includes(needle));

  for (const page of pages) {
    const text = pageText(page.content);
    if (!text.toLowerCase().includes(needle)) continue;
    const key = keyFor(page.kind, toIso(page.period_start));
    const period = parsePeriod(key);
    hits.push({
      kind: "journal",
      id: key,
      title: period ? periodTitle(period) : key,
      snippet: snippetAround(text, q),
      href: `/journal/${key}`,
      when: null,
    });
    if (hits.length >= PER_KIND) break;
  }

  for (const t of tasks.filter((t) => has(t.title, t.notes))) {
    const date = t.date ? toIso(t.date) : null;
    hits.push({
      kind: "task",
      id: t.id,
      title: t.title,
      snippet: t.notes ? snippetAround(t.notes, q) : "",
      href: date ? dayHref(date) : "/journal/repeating",
      when: date ? shortLabel(date) : t.repeatKind ? "Repeating" : null,
    });
  }

  for (const r of reflections.filter((r) =>
    has(r.title, r.note, r.why, r.learned, r.nextTime),
  )) {
    const date = toIso(r.date);
    const body = [r.note, r.why, r.learned, r.nextTime].find((s) =>
      s.toLowerCase().includes(needle),
    );
    hits.push({
      kind: "reflection",
      id: r.id,
      title: `${r.tag.emoji ? `${r.tag.emoji} ` : ""}${r.title}`,
      snippet: body ? snippetAround(body, q) : r.tag.name,
      href: dayHref(date),
      when: shortLabel(date),
    });
  }

  for (const e of times.filter((e) => has(e.activity))) {
    const date = toIso(e.date);
    hits.push({
      kind: "time",
      id: e.id,
      title: e.activity,
      snippet: `${e.start}–${e.end}`,
      href: dayHref(date),
      when: shortLabel(date),
    });
  }

  for (const e of expenses.filter((e) => has(e.note, e.category.name))) {
    const date = toIso(e.date);
    hits.push({
      kind: "expense",
      id: e.id,
      title: `${formatRupees(e.amount)} · ${e.note || e.category.name}`,
      snippet: `${e.category.emoji ? `${e.category.emoji} ` : ""}${e.category.name}`,
      href: dayHref(date),
      when: shortLabel(date),
    });
  }

  return Response.json(hits);
});
