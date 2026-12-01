"use client";

import { useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { weekday } from "@/lib/journal/period";
import {
  describeRule,
  WEEKDAY_NAMES,
  type RepeatKind,
  type RepeatRule,
} from "@/lib/planner/repeat";
import type { PlannerList, PlannerTask } from "@/lib/types";
import { usePlannerActions, type TaskInput } from "./use-planner";

type RepeatMode = "none" | RepeatKind;

const REPEAT_OPTIONS: { value: RepeatMode; label: string }[] = [
  { value: "none", label: "Doesn't repeat" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "On chosen weekdays" },
  { value: "interval", label: "Every few days" },
  { value: "monthly", label: "Every month" },
];

type FormState = {
  title: string;
  notes: string;
  listId: string;
  time: string;
  mode: RepeatMode;
  date: string;
  days: string[];
  every: string;
  start: string;
  end: string;
};

function initialState(
  task: PlannerTask | undefined,
  date: string,
  listId: string,
  repeat: boolean,
): FormState {
  const rule = task?.repeat;
  return {
    title: task?.title ?? "",
    notes: task?.notes ?? "",
    listId: task?.listId ?? listId,
    time: task?.time ?? "",
    mode: rule?.kind ?? (repeat ? "daily" : "none"),
    date: task?.date ?? date,
    days: (rule?.days.length ? rule.days : [weekday(date)]).map(String),
    every: String(rule?.every ?? 2),
    start: rule?.start ?? date,
    end: rule?.end ?? "",
  };
}

function toInput(form: FormState): TaskInput | string {
  const title = form.title.trim();
  if (!title) return "Give the task a name";
  if (!form.listId) return "Pick a section";
  let repeat: RepeatRule | null = null;
  if (form.mode !== "none") {
    if (!form.start) return "Pick a start date";
    if (form.mode === "weekly" && form.days.length === 0) {
      return "Pick at least one weekday";
    }
    const every = Number(form.every);
    if (form.mode === "interval" && !(every >= 1 && every <= 365)) {
      return "Repeat every 1 to 365 days";
    }
    if (form.end && form.end < form.start) {
      return "The end date is before the start date";
    }
    repeat = {
      kind: form.mode,
      days: form.mode === "weekly" ? form.days.map(Number) : [],
      every: form.mode === "interval" ? every : null,
      start: form.start,
      end: form.end || null,
    };
  } else if (!form.date) {
    return "Pick a day";
  }
  return {
    listId: form.listId,
    title,
    notes: form.notes,
    time: form.time || null,
    date: repeat ? null : form.date,
    repeat,
  };
}

/**
 * Add or edit a task. Mounted fresh each time it opens (keyed by the caller),
 * so the form always starts from the task or the defaults.
 */
export function TaskDialog({
  open,
  onOpenChange,
  lists,
  task,
  date,
  listId,
  repeat = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lists: PlannerList[];
  /** The task to edit; leave out to add a new one. */
  task?: PlannerTask;
  /** Default day for a new task, and start of a new repeat. */
  date: string;
  /** Default section for a new task. */
  listId?: string;
  /** Start a new task as repeating. */
  repeat?: boolean;
}) {
  const actions = usePlannerActions();
  const [form, setForm] = useState(() =>
    initialState(task, date, listId ?? lists[0]?.id ?? "", repeat),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<FormState>) =>
    setForm((f) => ({ ...f, ...patch }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const input = toInput(form);
    if (typeof input === "string") return setError(input);
    setSaving(true);
    const saved = task
      ? await actions.updateTask(task.id, input)
      : await actions.createTask(input);
    setSaving(false);
    if (saved) onOpenChange(false);
  }

  const preview =
    form.mode !== "none" && typeof toInput(form) !== "string"
      ? describeRule((toInput(form) as TaskInput).repeat!)
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
            <DialogDescription>
              {task?.repeat
                ? "Changes apply to every day this task repeats."
                : "Give it a time to show it under Schedule."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-title">Task</Label>
            <Input
              id="task-title"
              autoFocus
              value={form.title}
              maxLength={300}
              onChange={(e) => set({ title: e.target.value })}
              placeholder="What needs doing?"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label>Section</Label>
              <Select
                value={form.listId}
                onValueChange={(v) => set({ listId: v })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pick one" />
                </SelectTrigger>
                <SelectContent>
                  {lists.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="task-time">Time (optional)</Label>
              <div className="flex gap-1">
                <Input
                  id="task-time"
                  type="time"
                  value={form.time}
                  onChange={(e) => set({ time: e.target.value })}
                />
                {form.time ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Clear time"
                    onClick={() => set({ time: "" })}
                  >
                    ×
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Repeat</Label>
            <Select
              value={form.mode}
              onValueChange={(v) => set({ mode: v as RepeatMode })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPEAT_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {form.mode === "none" ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-date">Day</Label>
              <Input
                id="task-date"
                type="date"
                value={form.date}
                onChange={(e) => set({ date: e.target.value })}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-3 border p-3">
              {form.mode === "weekly" ? (
                <ToggleGroup
                  type="multiple"
                  variant="outline"
                  size="sm"
                  value={form.days}
                  onValueChange={(days) => set({ days })}
                  className="flex w-full flex-wrap"
                  aria-label="Weekdays"
                >
                  {WEEKDAY_NAMES.map((name, i) => (
                    <ToggleGroupItem
                      key={name}
                      value={String(i + 1)}
                      className="min-w-10 flex-1 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                    >
                      {name}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              ) : null}
              {form.mode === "interval" ? (
                <div className="flex items-center gap-2 text-sm">
                  <span>Every</span>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={365}
                    value={form.every}
                    onChange={(e) => set({ every: e.target.value })}
                    className="w-20"
                    aria-label="Days between repeats"
                  />
                  <span>days</span>
                </div>
              ) : null}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor="task-start">Starts</Label>
                  <Input
                    id="task-start"
                    type="date"
                    value={form.start}
                    onChange={(e) => set({ start: e.target.value })}
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor="task-end">Ends (optional)</Label>
                  <Input
                    id="task-end"
                    type="date"
                    value={form.end}
                    min={form.start}
                    onChange={(e) => set({ end: e.target.value })}
                  />
                </div>
              </div>
              {preview ? (
                <p className="text-xs text-muted-foreground">↻ {preview}</p>
              ) : null}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-notes">Notes (optional)</Label>
            <Textarea
              id="task-notes"
              rows={3}
              maxLength={5000}
              value={form.notes}
              onChange={(e) => set({ notes: e.target.value })}
            />
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : task ? "Save" : "Add task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
