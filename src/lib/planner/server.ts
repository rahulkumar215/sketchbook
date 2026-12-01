import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { addDays, parsePeriod, toIso, toUtcDate } from "@/lib/journal/period";
import { occursOn, type RepeatRule } from "@/lib/planner/repeat";
import { duration, summarizeTime } from "@/lib/planner/time";
import type {
  DayRating,
  DaySignal,
  PlannerDay,
  PlannerList,
  PlannerTask,
  TimeEntry,
} from "@/lib/types";

const timeScoreSelect = {
  date: true,
  start: true,
  end: true,
  urgent: true,
  important: true,
  counted: true,
} satisfies Prisma.TimeEntrySelect;

export const timeEntrySelect = {
  id: true,
  date: true,
  start: true,
  end: true,
  activity: true,
  urgent: true,
  important: true,
  counted: true,
  taskId: true,
  task: { select: { title: true } },
} satisfies Prisma.TimeEntrySelect;

export function toTimeEntry(
  row: Prisma.TimeEntryGetPayload<{ select: typeof timeEntrySelect }>,
): TimeEntry {
  const { task, date, ...rest } = row;
  return { ...rest, date: toIso(date), taskTitle: task?.title ?? null };
}

/** A day's time entries, earliest first. */
export async function timeEntriesOn(iso: string): Promise<TimeEntry[]> {
  const rows = await db().timeEntry.findMany({
    where: { date: toUtcDate(iso) },
    orderBy: [{ start: "asc" }, { createdAt: "asc" }],
    select: timeEntrySelect,
  });
  return rows.map(toTimeEntry);
}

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
  const [lists, oneOff, repeating, checks, overdue, rating, logged] =
    await Promise.all([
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
      dayRating(iso),
      db().timeEntry.findMany({
        where: { date: day, taskId: { not: null } },
        select: { taskId: true, start: true, end: true },
      }),
    ]);

  const status = new Map(checks.map((c) => [c.taskId, c.status]));
  const minutes = new Map<string, number>();
  for (const e of logged) {
    if (!e.taskId) continue;
    minutes.set(
      e.taskId,
      (minutes.get(e.taskId) ?? 0) + duration(e.start, e.end),
    );
  }
  const tasks = [
    ...oneOff.map(toTask),
    ...repeating.map(toTask).filter((t) => t.repeat && occursOn(t.repeat, iso)),
  ].map((t) => ({
    ...t,
    status: status.get(t.id) ?? null,
    minutes: minutes.get(t.id) ?? 0,
  }));

  return { date: iso, lists, tasks, overdue: overdue.map(toTask), rating };
}

const NO_RATING: DayRating = { productivity: null, mood: null, health: null };

export async function dayRating(iso: string): Promise<DayRating> {
  const row = await db().dayRating.findUnique({
    where: { date: toUtcDate(iso) },
    select: { productivity: true, mood: true, health: true },
  });
  return row ?? NO_RATING;
}

/**
 * Tasks done/total and ratings for every day from `from` to `to` that has
 * either. Repeating tasks count on the days their rule falls on; skipped
 * ones don't count. Paused tasks are left out, past days included.
 */
export async function daySignals(
  from: string,
  to: string,
): Promise<DaySignal[]> {
  const start = toUtcDate(from);
  const end = toUtcDate(to);
  const [oneOff, repeating, checks, ratings, entries] = await Promise.all([
    db().task.findMany({
      where: { date: { gte: start, lte: end }, archived: false },
      select: { id: true, date: true },
    }),
    db().task.findMany({
      where: {
        repeatKind: { not: null },
        archived: false,
        repeatStart: { lte: end },
        OR: [{ repeatEnd: null }, { repeatEnd: { gte: start } }],
      },
      select: taskSelect,
    }),
    db().taskCheck.findMany({
      where: { date: { gte: start, lte: end } },
      select: { taskId: true, date: true, status: true },
    }),
    db().dayRating.findMany({
      where: { date: { gte: start, lte: end } },
      select: { date: true, productivity: true, mood: true, health: true },
    }),
    db().timeEntry.findMany({
      where: { date: { gte: start, lte: end } },
      select: timeScoreSelect,
    }),
  ]);

  const status = new Map(
    checks.map((c) => [`${c.taskId}|${toIso(c.date)}`, c.status]),
  );
  const days = new Map<string, DaySignal>();
  const day = (iso: string) => {
    let signal = days.get(iso);
    if (!signal) {
      signal = { date: iso, tasks: null, rating: null, time: null };
      days.set(iso, signal);
    }
    return signal;
  };
  const count = (taskId: string, iso: string) => {
    const s = status.get(`${taskId}|${iso}`);
    if (s === "skipped") return;
    const signal = day(iso);
    signal.tasks ??= { done: 0, total: 0 };
    signal.tasks.total += 1;
    if (s === "done") signal.tasks.done += 1;
  };

  for (const task of oneOff) count(task.id, toIso(task.date!));
  const rules = repeating.flatMap((row) => {
    const rule = ruleOf(row);
    return rule ? [{ id: row.id, rule }] : [];
  });
  for (let iso = from; iso <= to; iso = addDays(iso, 1)) {
    for (const { id, rule } of rules) if (occursOn(rule, iso)) count(id, iso);
  }
  for (const { date, ...rating } of ratings) {
    if (rating.productivity || rating.mood || rating.health) {
      day(toIso(date)).rating = rating;
    }
  }
  const entriesByDay = Map.groupBy(entries, (e) => toIso(e.date));
  for (const [iso, dayEntries] of entriesByDay) {
    const { minutes, score } = summarizeTime(dayEntries);
    if (minutes) day(iso).time = { minutes, score };
  }
  return [...days.values()]
    .filter((s) => s.tasks || s.rating || s.time)
    .sort((a, b) => a.date.localeCompare(b.date));
}
