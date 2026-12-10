"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  Clock,
  MoreHorizontal,
  NotebookText,
  Plus,
  Repeat,
  Timer,
} from "lucide-react";
import { formatMinutes } from "@/lib/planner/time";
import Link from "next/link";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toErrorMessage } from "@/lib/client-api";
import { addDays, shortLabel } from "@/lib/journal/period";
import { describeRule } from "@/lib/planner/repeat";
import { plannerDayQuery } from "@/lib/queries";
import type {
  PlannerDay,
  PlannerList,
  PlannerTask,
  TaskStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { useToday } from "../journal/use-today";
import { TaskDialog } from "./task-dialog";
import { usePlannerActions } from "./use-planner";

/** Remounts the dialog on each open so its form starts fresh. */
let dialogKey = 0;
const nextDialogKey = () => ++dialogKey;

type DayTask = PlannerDay["tasks"][number];

const SUGGESTED_SECTIONS = ["Top priorities", "Personal", "Daily"];

/** A square checkbox with a finger-sized hit area. */
function TaskCheckbox({
  status,
  title,
  onToggle,
}: {
  status: TaskStatus;
  title: string;
  onToggle: () => void;
}) {
  const done = status === "done";
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={title}
      onClick={onToggle}
      className="-my-1 -ml-1.5 flex size-9 shrink-0 items-center justify-center sm:size-7"
    >
      <span
        className={cn(
          "flex size-4 items-center justify-center border transition-colors",
          done
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/60 bg-background",
          status === "skipped" && "border-dashed",
        )}
      >
        {done ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

function TaskRow({
  task,
  date,
  sectionName,
  time,
  onEdit,
  onDelete,
}: {
  task: DayTask;
  date: string;
  /** Schedule rows lead with the time. */
  time?: string;
  /** Shown under Schedule, where tasks from every section mix. */
  sectionName?: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const actions = usePlannerActions();
  const done = task.status === "done";
  const skipped = task.status === "skipped";
  const setStatus = (status: TaskStatus) =>
    void actions.setStatus(task.id, date, status);

  return (
    <li className="group flex min-h-10 items-center gap-1.5 py-0.5 pr-1">
      {time ? (
        <span className="w-11 shrink-0 text-xs text-muted-foreground tabular-nums">
          {time}
        </span>
      ) : null}
      <TaskCheckbox
        status={task.status}
        title={task.title}
        onToggle={() => setStatus(done ? null : "done")}
      />
      <button
        type="button"
        onClick={onEdit}
        className="flex min-w-0 flex-1 flex-col items-start py-1 text-left"
      >
        <span
          className={cn(
            "w-full truncate text-sm",
            done && "text-muted-foreground line-through",
            skipped && "text-muted-foreground/70",
          )}
        >
          {task.title}
        </span>
        {sectionName || task.repeat || task.notes || skipped || task.minutes ? (
          <span className="flex w-full items-center gap-1.5 text-[11px] text-muted-foreground">
            {skipped ? <span className="font-medium">Skipped</span> : null}
            {sectionName ? (
              <span className="truncate">{sectionName}</span>
            ) : null}
            {task.repeat ? (
              <span className="flex shrink-0 items-center gap-0.5">
                <Repeat className="size-3" />
                {describeRule(task.repeat)}
              </span>
            ) : null}
            {task.minutes ? (
              <span
                className="flex shrink-0 items-center gap-0.5"
                title="Time logged on this task today"
              >
                <Timer className="size-3" aria-hidden />
                {formatMinutes(task.minutes)}
              </span>
            ) : null}
            {task.notes ? (
              <NotebookText
                className="size-3 shrink-0"
                aria-label="Has notes"
              />
            ) : null}
          </span>
        ) : null}
      </button>
      {/* non-modal: its items open Dialogs (see drawing-card.tsx) */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`More for ${task.title}`}
            className="shrink-0 text-muted-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 sm:data-[state=open]:opacity-100"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
          {task.repeat ? (
            <DropdownMenuItem
              onSelect={() => setStatus(skipped ? null : "skipped")}
            >
              {skipped ? "Don't skip this day" : "Skip this day"}
            </DropdownMenuItem>
          ) : null}
          {task.date && !done ? (
            <DropdownMenuItem
              onSelect={() =>
                void actions.moveTasks([task.id], addDays(date, 1))
              }
            >
              Move to tomorrow
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

/** Type and press Enter: a one-off task for this day in this section. */
function QuickAdd({ listId, date }: { listId: string; date: string }) {
  const actions = usePlannerActions();
  const [title, setTitle] = useState("");

  // Clears at once and keeps focus, so several tasks can be typed in a row.
  // A failed add puts the text back (unless something new was typed).
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setTitle("");
    const created = await actions.createTask({
      listId,
      title: trimmed,
      notes: "",
      time: null,
      date,
      repeat: null,
    });
    if (!created) setTitle((current) => current || trimmed);
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-1.5 pl-1">
      <Plus className="size-3.5 shrink-0 text-muted-foreground" />
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task"
        aria-label="Add a task"
        maxLength={300}
        enterKeyHint="done"
        className="h-9 border-transparent bg-transparent px-1 shadow-none hover:border-input focus-visible:border-input sm:h-8"
      />
    </form>
  );
}

function SectionHeader({
  list,
  count,
  isFirst,
  isLast,
  onAdd,
  onMove,
  onDelete,
}: {
  list: PlannerList;
  count: { done: number; total: number };
  isFirst: boolean;
  isLast: boolean;
  onAdd: () => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}) {
  const actions = usePlannerActions();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(list.name);

  async function rename(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed && trimmed !== list.name)
      await actions.renameList(list.id, trimmed);
    setRenaming(false);
  }

  if (renaming) {
    return (
      <form onSubmit={rename} className="flex items-center gap-1.5">
        <Input
          autoFocus
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onBlur={rename}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setName(list.name);
              setRenaming(false);
            }
          }}
          aria-label="Section name"
          className="h-8"
        />
      </form>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <h3 className="min-w-0 flex-1 truncate text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {list.name}
      </h3>
      {count.total ? (
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {count.done}/{count.total}
        </span>
      ) : null}
      {/* non-modal: its items open Dialogs (see drawing-card.tsx) */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`More for section ${list.name}`}
            className="text-muted-foreground"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onAdd}>
            Add task with details…
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              setName(list.name);
              setRenaming(true);
            }}
          >
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isFirst} onSelect={() => onMove(-1)}>
            Move up
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isLast} onSelect={() => onMove(1)}>
            Move down
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            Delete section
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Name a section: free text, with a few one-tap suggestions. */
function AddSection({
  existing,
  first,
}: {
  existing: PlannerList[];
  first: boolean;
}) {
  const actions = usePlannerActions();
  const [open, setOpen] = useState(first);
  const [name, setName] = useState("");
  const suggestions = SUGGESTED_SECTIONS.filter(
    (s) => !existing.some((l) => l.name.toLowerCase() === s.toLowerCase()),
  );

  async function add(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (await actions.createList(trimmed)) {
      setName("");
      setOpen(first);
    }
  }

  if (!open) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="self-start text-muted-foreground"
        onClick={() => setOpen(true)}
      >
        <Plus /> Add section
      </Button>
    );
  }

  return (
    <div
      className={cn("flex flex-col gap-2", first && "border border-dashed p-3")}
    >
      {first ? (
        <p className="text-sm text-muted-foreground">
          Sections group your tasks. Name them whatever you like.
        </p>
      ) : null}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void add(name);
        }}
        className="flex gap-1.5"
      >
        <Input
          autoFocus={!first}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !first) setOpen(false);
          }}
          placeholder="Section name"
          aria-label="Section name"
          className="h-9"
        />
        <Button type="submit" size="sm" className="h-9">
          Add
        </Button>
      </form>
      {suggestions.length ? (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <Button
              key={s}
              variant="outline"
              size="xs"
              onClick={() => void add(s)}
            >
              + {s}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Unfinished one-off tasks from earlier days, shown on today. */
function Overdue({ tasks, today }: { tasks: PlannerTask[]; today: string }) {
  const actions = usePlannerActions();
  const [open, setOpen] = useState(false);
  if (!tasks.length) return null;
  return (
    <div className="flex flex-col gap-2 border border-amber-500/40 bg-amber-500/5 p-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="min-w-0 flex-1 text-left font-medium"
        >
          {tasks.length} unfinished from earlier days {open ? "▴" : "▾"}
        </button>
        <Button
          size="xs"
          variant="outline"
          onClick={() =>
            void actions.moveTasks(
              tasks.map((t) => t.id),
              today,
            )
          }
        >
          Move all to today
        </Button>
      </div>
      {open ? (
        <ul className="flex flex-col gap-1 text-xs">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-2">
              <Link
                href={`/journal/${t.date}`}
                className="w-14 shrink-0 text-muted-foreground hover:underline"
              >
                {t.date ? shortLabel(t.date) : ""}
              </Link>
              <span className="min-w-0 flex-1 truncate">{t.title}</span>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={`Move ${t.title} to today`}
                onClick={() => void actions.moveTasks([t.id], today)}
              >
                <ArrowRight />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type DialogState = { key: number; task?: PlannerTask; listId?: string };
type ConfirmState =
  { kind: "task"; task: PlannerTask } | { kind: "list"; list: PlannerList };

export function DayPlanner({ date }: { date: string }) {
  const today = useToday();
  const isToday = date === today;
  const actions = usePlannerActions();
  const { data, error, isPending, refetch } = useQuery(
    plannerDayQuery(date, isToday),
  );
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  if (isPending) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex items-center gap-3 border p-3 text-sm">
        <span className="text-destructive">{toErrorMessage(error)}</span>
        <Button variant="outline" size="xs" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const { lists, tasks, overdue } = data;
  const listName = new Map(lists.map((l) => [l.id, l.name]));
  const timed = tasks
    .filter((t) => t.time)
    .sort((a, b) => a.time!.localeCompare(b.time!));
  const counted = tasks.filter((t) => t.status !== "skipped");
  const doneCount = counted.filter((t) => t.status === "done").length;
  const unfinished = tasks.filter((t) => t.date && t.status !== "done");
  const tomorrow = addDays(date, 1);

  const openNew = (listId?: string) =>
    setDialog({ key: nextDialogKey(), listId });
  const openEdit = (task: PlannerTask) =>
    setDialog({ key: nextDialogKey(), task });
  const askDelete = (task: PlannerTask) =>
    task.repeat
      ? setConfirm({ kind: "task", task })
      : void actions.deleteTask(task.id);
  const move = (index: number, direction: -1 | 1) => {
    const ids = lists.map((l) => l.id);
    [ids[index], ids[index + direction]] = [ids[index + direction], ids[index]];
    void actions.reorderLists(ids);
  };
  const row = (task: DayTask, sectionName?: string) => (
    <TaskRow
      key={task.id}
      task={task}
      date={date}
      sectionName={sectionName}
      time={sectionName !== undefined ? (task.time ?? undefined) : undefined}
      onEdit={() => openEdit(task)}
      onDelete={() => askDelete(task)}
    />
  );

  return (
    <section aria-label="Planner" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold">Plan</h2>
        {counted.length ? (
          <span className="text-xs text-muted-foreground tabular-nums">
            {doneCount}/{counted.length} done
          </span>
        ) : null}
        <div className="flex-1" />
        {lists.length ? (
          <Button size="sm" variant="outline" onClick={() => openNew()}>
            <Plus /> Task
          </Button>
        ) : null}
      </div>

      {isToday && today ? <Overdue tasks={overdue} today={today} /> : null}

      {timed.length ? (
        <div className="flex flex-col gap-1">
          <h3 className="flex items-center gap-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <Clock className="size-3" /> Schedule
          </h3>
          <ul className="flex flex-col">
            {timed.map((t) => row(t, listName.get(t.listId) ?? ""))}
          </ul>
        </div>
      ) : null}

      {lists.map((list, index) => {
        const inList = tasks.filter((t) => t.listId === list.id);
        const shown = inList.filter((t) => !t.time);
        const listCounted = inList.filter((t) => t.status !== "skipped");
        return (
          <div key={list.id} className="flex flex-col gap-0.5">
            <SectionHeader
              list={list}
              count={{
                done: listCounted.filter((t) => t.status === "done").length,
                total: listCounted.length,
              }}
              isFirst={index === 0}
              isLast={index === lists.length - 1}
              onAdd={() => openNew(list.id)}
              onMove={(direction) => move(index, direction)}
              onDelete={() => setConfirm({ kind: "list", list })}
            />
            {shown.length ? (
              <ul className="flex flex-col">{shown.map((t) => row(t))}</ul>
            ) : null}
            <QuickAdd listId={list.id} date={date} />
          </div>
        );
      })}

      <AddSection
        // Remount when the first section appears, so the form collapses.
        key={lists.length === 0 ? "first" : "more"}
        existing={lists}
        first={lists.length === 0}
      />

      {unfinished.length ? (
        <Button
          variant="ghost"
          size="sm"
          className="self-start text-muted-foreground"
          onClick={() =>
            void actions.moveTasks(
              unfinished.map((t) => t.id),
              tomorrow,
            )
          }
        >
          Move {unfinished.length} unfinished to tomorrow <ArrowRight />
        </Button>
      ) : null}

      <Link
        href="/journal/repeating"
        className="flex items-center gap-1 self-start text-xs text-muted-foreground hover:text-foreground hover:underline"
      >
        <Repeat className="size-3" /> Manage repeating tasks
      </Link>

      {dialog ? (
        <TaskDialog
          key={dialog.key}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          lists={lists}
          task={dialog.task}
          listId={dialog.listId}
          date={date}
        />
      ) : null}

      <AlertDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "list"
                ? `Delete the section "${confirm.list.name}"?`
                : `Delete "${confirm?.task.title}"?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "list"
                ? "Every task in it goes too, on every day, including repeating tasks and their history. This can't be undone."
                : "It disappears from every day, and its done and skipped history goes with it. To stop it without losing history, pause it on the Repeating tasks page."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (confirm?.kind === "list")
                  void actions.deleteList(confirm.list.id);
                if (confirm?.kind === "task")
                  void actions.deleteTask(confirm.task.id);
                setConfirm(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
