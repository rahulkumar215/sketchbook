"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Coffee, Link2, TriangleAlert } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useToday } from "@/components/journal/use-today";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/toggle";
import { apiFetch, toErrorMessage } from "@/lib/client-api";
import {
  duration,
  formatMinutes,
  overlapping,
  quadrantInfo,
  quadrantOf,
  QUADRANTS,
  summarizeTime,
} from "@/lib/planner/time";
import {
  invalidatePlanner,
  plannerDayQuery,
  timeEntriesQuery,
} from "@/lib/queries";
import type { TimeEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

type Draft = {
  start: string;
  end: string;
  activity: string;
  urgent: boolean;
  important: boolean;
  counted: boolean;
  taskId: string | null;
};

const NO_TASK = "none";

/** The device's time now, "HH:MM". */
function nowClock(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function useTimeActions(date: string) {
  const queryClient = useQueryClient();
  return useMemo(() => {
    async function run(failure: string, request: () => Promise<unknown>) {
      try {
        await request();
        return true;
      } catch (error) {
        toast.error(`${failure}: ${toErrorMessage(error)}`);
        return false;
      } finally {
        void invalidatePlanner(queryClient);
      }
    }
    return {
      add: (draft: Draft) =>
        run("Couldn't log the time", () =>
          apiFetch("/api/planner/time", {
            method: "POST",
            json: { ...draft, date },
          }),
        ),
      update: (id: string, draft: Draft) =>
        run("Couldn't save the entry", () =>
          apiFetch(`/api/planner/time/${id}`, { method: "PATCH", json: draft }),
        ),
      remove: (id: string) =>
        run("Couldn't delete the entry", () =>
          apiFetch(`/api/planner/time/${id}`, { method: "DELETE" }),
        ),
    };
  }, [date, queryClient]);
}

function QuadrantTag({
  urgent,
  important,
  counted,
}: Pick<Draft, "urgent" | "important" | "counted">) {
  if (!counted) {
    return (
      <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <Coffee className="size-3" aria-hidden /> Not counted
      </span>
    );
  }
  const q = quadrantInfo(quadrantOf(urgent, important));
  return (
    <span
      className="flex items-center gap-1 text-[11px] text-muted-foreground"
      title={q.hint}
    >
      <span
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: q.color }}
        aria-hidden
      />
      {q.label}
    </span>
  );
}

/** Where the counted time went, as one stacked bar with a labelled legend. */
function Breakdown({ entries }: { entries: TimeEntry[] }) {
  const { minutes, byQuadrant, score } = summarizeTime(entries);
  const counted = QUADRANTS.reduce((sum, q) => sum + byQuadrant[q.key], 0);
  if (!minutes) return null;

  return (
    <div className="flex flex-col gap-2 border p-3">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl font-semibold tabular-nums">
            {score ?? "—"}
          </span>
          <span className="text-xs text-muted-foreground">time score</span>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatMinutes(minutes)} logged
          {counted !== minutes
            ? ` · ${formatMinutes(minutes - counted)} not counted`
            : ""}
        </span>
      </div>
      {counted ? (
        <>
          <div
            className="flex h-2.5 gap-0.5 overflow-hidden"
            role="img"
            aria-label={QUADRANTS.filter((q) => byQuadrant[q.key])
              .map((q) => `${q.label} ${formatMinutes(byQuadrant[q.key])}`)
              .join(", ")}
          >
            {QUADRANTS.filter((q) => byQuadrant[q.key]).map((q) => (
              <span
                key={q.key}
                className="h-full first:rounded-l-sm last:rounded-r-sm"
                style={{
                  backgroundColor: q.color,
                  width: `${(byQuadrant[q.key] / counted) * 100}%`,
                }}
                title={`${q.label} (${q.hint}): ${formatMinutes(byQuadrant[q.key])}`}
              />
            ))}
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {QUADRANTS.map((q) => (
              <li
                key={q.key}
                className="flex items-center gap-1.5"
                title={q.hint}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: q.color }}
                  aria-hidden
                />
                <span className="min-w-0 truncate">{q.label}</span>
                <span className="ml-auto text-muted-foreground tabular-nums">
                  {byQuadrant[q.key] ? formatMinutes(byQuadrant[q.key]) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function ClockField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex items-center justify-between gap-1">
        <Label htmlFor={id} className="text-xs">
          {label}
        </Label>
        <button
          type="button"
          className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          aria-label={`${label}: use the time now`}
          onClick={() => onChange(nowClock())}
        >
          Now
        </button>
      </div>
      <Input
        id={id}
        type="time"
        step={300}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-w-0"
      />
    </div>
  );
}

/** The fields for one entry, shared by the quick form and the edit dialog. */
function EntryFields({
  idPrefix,
  draft,
  setDraft,
  tasks,
}: {
  idPrefix: string;
  draft: Draft;
  setDraft: (draft: Draft) => void;
  tasks: { id: string; title: string }[];
}) {
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft({ ...draft, [key]: value });
  const q = quadrantInfo(quadrantOf(draft.urgent, draft.important));
  // A linked task that isn't on this day any more still shows its name.
  const taskOptions =
    draft.taskId && !tasks.some((t) => t.id === draft.taskId)
      ? [...tasks, { id: draft.taskId, title: "Linked task" }]
      : tasks;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <ClockField
          id={`${idPrefix}-start`}
          label="From"
          value={draft.start}
          onChange={(v) => set("start", v)}
        />
        <ClockField
          id={`${idPrefix}-end`}
          label="To"
          value={draft.end}
          onChange={(v) => set("end", v)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-activity`} className="text-xs">
          What were you doing?
        </Label>
        <Input
          id={`${idPrefix}-activity`}
          value={draft.activity}
          maxLength={200}
          placeholder="Reading, a meeting, cooking…"
          onChange={(e) => set("activity", e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap gap-1.5">
          <Toggle
            variant="outline"
            size="sm"
            pressed={draft.urgent}
            onPressedChange={(v) => set("urgent", v)}
            disabled={!draft.counted}
            className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            Urgent
          </Toggle>
          <Toggle
            variant="outline"
            size="sm"
            pressed={draft.important}
            onPressedChange={(v) => set("important", v)}
            disabled={!draft.counted}
            className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            Important
          </Toggle>
          <Toggle
            variant="outline"
            size="sm"
            pressed={!draft.counted}
            onPressedChange={(v) => set("counted", !v)}
            className="data-[state=on]:bg-accent data-[state=on]:font-semibold"
          >
            <Coffee aria-hidden /> Break
          </Toggle>
        </div>
        <span className="text-[11px] text-muted-foreground">
          {draft.counted
            ? `${q.label}: ${q.hint.toLowerCase()}`
            : "Breaks and sleep show in the list but don't change the score"}
        </span>
      </div>
      {taskOptions.length ? (
        <div className="flex flex-col gap-1">
          <Label className="text-xs">Task (optional)</Label>
          <Select
            value={draft.taskId ?? NO_TASK}
            onValueChange={(v) => set("taskId", v === NO_TASK ? null : v)}
          >
            <SelectTrigger className="w-full" aria-label="Task">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_TASK}>No task</SelectItem>
              {taskOptions.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
    </div>
  );
}

function problemWith(draft: Draft): string | null {
  if (!draft.start || !draft.end) return "Set both times";
  if (draft.end <= draft.start) {
    return "The end must be after the start. Split entries at midnight.";
  }
  if (!draft.activity.trim()) return "Say what you were doing";
  return null;
}

function blankDraft(start: string): Draft {
  return {
    start,
    end: "",
    activity: "",
    urgent: false,
    important: false,
    counted: true,
    taskId: null,
  };
}

function QuickLog({
  date,
  start,
  tasks,
}: {
  date: string;
  start: string;
  tasks: { id: string; title: string }[];
}) {
  const actions = useTimeActions(date);
  const [draft, setDraft] = useState(() => blankDraft(start));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = problemWith(draft);
    setError(problem);
    if (problem) return;
    setSaving(true);
    const ok = await actions.add(draft);
    setSaving(false);
    // The next block usually starts where this one ended.
    if (ok) setDraft(blankDraft(draft.end));
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 border p-3"
      aria-label="Log time"
      noValidate
    >
      <h3 className="text-sm font-semibold">Log time</h3>
      <EntryFields
        idPrefix="log"
        draft={draft}
        setDraft={setDraft}
        tasks={tasks}
      />
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="sm" disabled={saving} className="self-end">
        {saving ? "Saving…" : "Add entry"}
      </Button>
    </form>
  );
}

function EditDialog({
  entry,
  date,
  tasks,
  onClose,
}: {
  entry: TimeEntry;
  date: string;
  tasks: { id: string; title: string }[];
  onClose: () => void;
}) {
  const actions = useTimeActions(date);
  const [draft, setDraft] = useState<Draft>({
    start: entry.start,
    end: entry.end === "24:00" ? "23:59" : entry.end,
    activity: entry.activity,
    urgent: entry.urgent,
    important: entry.important,
    counted: entry.counted,
    taskId: entry.taskId,
  });
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    const problem = problemWith(draft);
    setError(problem);
    if (problem) return;
    if (await actions.update(entry.id, draft)) onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <form onSubmit={save} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Edit time entry</DialogTitle>
            <DialogDescription>
              {entry.start}–{entry.end} · {entry.activity}
            </DialogDescription>
          </DialogHeader>
          <EntryFields
            idPrefix="edit"
            draft={draft}
            setDraft={setDraft}
            tasks={tasks}
          />
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter className="flex-row justify-between sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              onClick={async () => {
                if (await actions.remove(entry.id)) onClose();
              }}
            >
              Delete
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EntryRow({
  entry,
  overlaps,
  onEdit,
}: {
  entry: TimeEntry;
  overlaps: boolean;
  onEdit: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-accent/50"
      >
        <span className="flex w-24 shrink-0 flex-col text-xs tabular-nums">
          <span>
            {entry.start}–{entry.end}
          </span>
          <span className="text-muted-foreground">
            {formatMinutes(duration(entry.start, entry.end))}
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={cn(
              "truncate text-sm",
              !entry.counted && "text-muted-foreground",
            )}
          >
            {entry.activity}
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <QuadrantTag {...entry} />
            {entry.taskTitle ? (
              <span className="flex min-w-0 items-center gap-0.5 text-[11px] text-muted-foreground">
                <Link2 className="size-3 shrink-0" aria-hidden />
                <span className="truncate">{entry.taskTitle}</span>
              </span>
            ) : null}
            {overlaps ? (
              <span className="flex items-center gap-0.5 text-[11px] text-destructive">
                <TriangleAlert className="size-3" aria-hidden /> Overlaps
              </span>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * The day's time blocks, each urgent and/or important, and the score they
 * add up to. Entries can be linked to the day's tasks.
 */
export function TimeTracker({ date }: { date: string }) {
  const today = useToday();
  const entries = useQuery(timeEntriesQuery(date));
  const day = useQuery(plannerDayQuery(date, date === today));
  const [editing, setEditing] = useState<TimeEntry | null>(null);

  if (entries.isPending) return <Skeleton className="h-64" />;
  if (entries.error) {
    return (
      <div className="flex items-center gap-3 border p-3 text-sm">
        <span className="text-destructive">
          {toErrorMessage(entries.error)}
        </span>
        <Button
          variant="outline"
          size="xs"
          onClick={() => void entries.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  const list = entries.data;
  const tasks = (day.data?.tasks ?? []).map((t) => ({
    id: t.id,
    title: t.title,
  }));
  const clash = overlapping(list);
  const lastEnd = list.reduce((max, e) => (e.end > max ? e.end : max), "");
  const nextStart = lastEnd && lastEnd < "24:00" ? lastEnd : "09:00";

  return (
    <section aria-label="Time tracker" className="flex flex-col gap-4">
      <Breakdown entries={list} />
      {list.length ? (
        <ul className="flex flex-col divide-y border">
          {list.map((e) => (
            <EntryRow
              key={e.id}
              entry={e}
              overlaps={clash.has(e.id)}
              onEdit={() => setEditing(e)}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Nothing logged yet. Add what you did and when, and mark whether it was
          urgent or important. The day gets a time score from it.
        </p>
      )}
      <QuickLog key={nextStart} date={date} start={nextStart} tasks={tasks} />
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">How the score works</summary>
        <table className="mt-2 w-full border-collapse text-left">
          <thead>
            <tr className="border-b">
              <th className="py-1 pr-2 font-medium">Type</th>
              <th className="py-1 pr-2 font-medium">When it&apos;s…</th>
              <th className="py-1 text-right font-medium">Counts</th>
            </tr>
          </thead>
          <tbody>
            {QUADRANTS.map((q) => (
              <tr key={q.key} className="border-b border-border/60">
                <td className="py-1 pr-2 whitespace-nowrap text-foreground">
                  <span
                    className="mr-1.5 inline-block size-2 align-middle"
                    style={{ background: q.color }}
                    aria-hidden
                  />
                  {q.label}
                </td>
                <td className="py-1 pr-2">{q.hint}</td>
                <td className="py-1 text-right tabular-nums text-foreground">
                  {Math.round(q.weight * 100)}%
                </td>
              </tr>
            ))}
            <tr>
              <td className="py-1 pr-2 text-foreground">Break</td>
              <td className="py-1 pr-2">Rest, meals</td>
              <td className="py-1 text-right">Left out</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-2">
          Score = weighted time ÷ counted time, 0 to 100. For example, 2 h of
          Plan and 1 h of Drop scores (2 × 100% + 1 × 0%) ÷ 3 h = 67.
        </p>
      </details>
      {editing ? (
        <EditDialog
          key={editing.id}
          entry={editing}
          date={date}
          tasks={tasks}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </section>
  );
}
