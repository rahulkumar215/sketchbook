import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { parsePeriod, toIso, toUtcDate } from "@/lib/journal/period";
import { occursOn, type RepeatRule } from "@/lib/planner/repeat";
import type { PlannerDay, PlannerList, PlannerTask } from "@/lib/types";

export const taskSelect = {
  id: true,
  listId: true,
  title: true,
  notes: true,
  time: true,
  date: true,
  repeatKind: true,
  repeatDays: true,
  repeatEvery: true,
  repeatStart: true,
  repeatEnd: true,
  archived: true,
} satisfies Prisma.TaskSelect;

type TaskRow = Prisma.TaskGetPayload<{ select: typeof taskSelect }>;

export function ruleOf(row: TaskRow): RepeatRule | null {
  if (!row.repeatKind || !row.repeatStart) return null;
  return {
    kind: row.repeatKind,
    days: row.repeatDays,
    every: row.repeatEvery,
    start: toIso(row.repeatStart),
    end: row.repeatEnd ? toIso(row.repeatEnd) : null,
  };
}

export function toTask(row: TaskRow): PlannerTask {
  return {
    id: row.id,
    listId: row.listId,
    title: row.title,
    notes: row.notes,
    time: row.time,
    date: row.date ? toIso(row.date) : null,
    repeat: ruleOf(row),
    archived: row.archived,
  };
}

type ScheduleColumns = {
  date: Date | null;
  repeatKind: RepeatRule["kind"] | null;
  repeatDays: number[];
  repeatEvery: number | null;
  repeatStart: Date | null;
  repeatEnd: Date | null;
};

/** Columns for a task's day or repeat rule; setting one clears the other. */
export function scheduleData(input: {
  date?: string | null;
  repeat?: RepeatRule | null;
}): Partial<ScheduleColumns> {
  if (input.repeat) {
    return {
      date: null,
      repeatKind: input.repeat.kind,
      repeatDays: input.repeat.days,
      repeatEvery: input.repeat.every,
      repeatStart: toUtcDate(input.repeat.start),
      repeatEnd: input.repeat.end ? toUtcDate(input.repeat.end) : null,
    };
  }
  if (input.date) {
    return {
      date: toUtcDate(input.date),
      repeatKind: null,
      repeatDays: [],
      repeatEvery: null,
      repeatStart: null,
      repeatEnd: null,
    };
  }
  return {};
}

export async function listLists(): Promise<PlannerList[]> {
  return db().taskList.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, position: true },
  });
}

/** "YYYY-MM-DD" from a route param, or null if it isn't a real day. */
export function dayParam(value: string): string | null {
  const period = parsePeriod(value);
  return period?.kind === "day" ? period.start : null;
}

const byTimeThenCreated = { createdAt: "asc" } as const;

export async function plannerDay(
  iso: string,
  withOverdue: boolean,
): Promise<PlannerDay> {
  const day = toUtcDate(iso);
  const [lists, oneOff, repeating, checks, overdue] = await Promise.all([
    listLists(),
    db().task.findMany({
      where: { date: day, archived: false },
      orderBy: byTimeThenCreated,
      select: taskSelect,
    }),
    db().task.findMany({
      where: {
        repeatKind: { not: null },
        archived: false,
        repeatStart: { lte: day },
        OR: [{ repeatEnd: null }, { repeatEnd: { gte: day } }],
      },
      orderBy: byTimeThenCreated,
      select: taskSelect,
    }),
    db().taskCheck.findMany({
      where: { date: day },
      select: { taskId: true, status: true },
    }),
    withOverdue
      ? db().task.findMany({
          where: {
            date: { lt: day },
            archived: false,
            checks: { none: { status: "done" } },
          },
          orderBy: [{ date: "asc" }, { createdAt: "asc" }],
          take: 100,
          select: taskSelect,
        })
      : Promise.resolve([]),
  ]);

  const status = new Map(checks.map((c) => [c.taskId, c.status]));
  const tasks = [
    ...oneOff.map(toTask),
    ...repeating.map(toTask).filter((t) => t.repeat && occursOn(t.repeat, iso)),
  ].map((t) => ({ ...t, status: status.get(t.id) ?? null }));

  return { date: iso, lists, tasks, overdue: overdue.map(toTask) };
}
