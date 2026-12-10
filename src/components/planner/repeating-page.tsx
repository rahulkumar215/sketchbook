"use client";

import { useQuery } from "@tanstack/react-query";
import { MoreHorizontal, Plus, Repeat } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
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
import { Skeleton } from "@/components/ui/skeleton";
import { toErrorMessage } from "@/lib/client-api";
import { shortLabel } from "@/lib/journal/period";
import { describeRule, nextOccurrence } from "@/lib/planner/repeat";
import { plannerListsQuery, repeatingTasksQuery } from "@/lib/queries";
import type { PlannerTask } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useToday } from "../journal/use-today";
import { TaskDialog } from "./task-dialog";
import { usePlannerActions } from "./use-planner";

/** Remounts the dialog on each open so its form starts fresh. */
let dialogKey = 0;
const nextDialogKey = () => ++dialogKey;

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));

/** "From 1 Dec 2026 until 31 Mar 2027 · next Thu 3". */
function ruleDetails(task: PlannerTask, today: string | null): string {
  const rule = task.repeat!;
  const parts = [
    `From ${longDate(rule.start)}${rule.end ? ` until ${longDate(rule.end)}` : ""}`,
  ];
  if (task.archived) return parts.join(" · ");
  if (today) {
    const next = nextOccurrence(rule, today);
    parts.push(
      next === today ? "today" : next ? `next ${shortLabel(next)}` : "finished",
    );
  }
  return parts.join(" · ");
}

function TaskItem({
  task,
  today,
  onEdit,
  onDelete,
}: {
  task: PlannerTask;
  today: string | null;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const actions = usePlannerActions();
  return (
    <li
      className={cn(
        "flex items-center gap-2 border-b px-1 py-2 last:border-b-0",
        task.archived && "opacity-60",
      )}
    >
      <button
        type="button"
        onClick={onEdit}
        className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left"
      >
        <span className="flex w-full items-center gap-2 text-sm">
          <span className="truncate">{task.title}</span>
          {task.archived ? (
            <span className="shrink-0 border px-1 text-[10px] text-muted-foreground uppercase">
              Paused
            </span>
          ) : null}
        </span>
        <span className="flex w-full flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Repeat className="size-3" />
            {describeRule(task.repeat!)}
            {task.time ? ` at ${task.time}` : ""}
          </span>
          <span>{ruleDetails(task, today)}</span>
        </span>
      </button>
      {/* non-modal: its items open Dialogs (see drawing-card.tsx) */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`More for ${task.title}`}
            className="shrink-0 text-muted-foreground"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              void actions.updateTask(task.id, { archived: !task.archived })
            }
          >
            {task.archived ? "Resume" : "Pause"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

/** Every repeating task in one place: edit rules, pause, resume, delete. */
export function RepeatingPage() {
  const today = useToday();
  const actions = usePlannerActions();
  const lists = useQuery(plannerListsQuery);
  const tasks = useQuery(repeatingTasksQuery);
  const [dialog, setDialog] = useState<{
    key: number;
    task?: PlannerTask;
  } | null>(null);
  const [deleting, setDeleting] = useState<PlannerTask | null>(null);

  const error = lists.error ?? tasks.error;
  const loading = lists.isPending || tasks.isPending;
  const allLists = lists.data ?? [];
  const allTasks = tasks.data ?? [];

  return (
    <>
      <PageHeader
        title="Repeating tasks"
        description="Tasks that come back on their own"
        actions={
          allLists.length ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDialog({ key: nextDialogKey() })}
            >
              <Plus /> New
            </Button>
          ) : null
        }
      />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-3 py-4 md:px-6">
        {error ? (
          <div className="flex items-center gap-3 border p-3 text-sm">
            <span className="text-destructive">{toErrorMessage(error)}</span>
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                void lists.refetch();
                void tasks.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        ) : loading ? (
          <Skeleton className="h-48" />
        ) : !allLists.length ? (
          <p className="text-sm text-muted-foreground">
            Add a section on{" "}
            <Link href="/journal/today" className="underline">
              today&apos;s page
            </Link>{" "}
            first, then add repeating tasks to it.
          </p>
        ) : !allTasks.length ? (
          <div className="flex flex-col items-start gap-3 border border-dashed p-4 text-sm">
            <p className="text-muted-foreground">
              Nothing repeats yet. Daily reviews, workouts and weekly chores go
              here: one task, ticked off separately each day.
            </p>
            <Button
              size="sm"
              onClick={() => setDialog({ key: nextDialogKey() })}
            >
              <Plus /> New repeating task
            </Button>
          </div>
        ) : (
          allLists.map((list) => {
            const inList = allTasks.filter((t) => t.listId === list.id);
            if (!inList.length) return null;
            return (
              <section key={list.id} className="flex flex-col gap-1">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {list.name}
                </h2>
                <ul className="flex flex-col border">
                  {inList.map((task) => (
                    <TaskItem
                      key={task.id}
                      task={task}
                      today={today}
                      onEdit={() => setDialog({ key: nextDialogKey(), task })}
                      onDelete={() => setDeleting(task)}
                    />
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </main>

      {dialog && today ? (
        <TaskDialog
          key={dialog.key}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          lists={allLists}
          task={dialog.task}
          date={today}
          repeat
        />
      ) : null}

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete &ldquo;{deleting?.title}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              It disappears from every day, and its done and skipped history
              goes with it. Pause it instead to keep the history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deleting) void actions.deleteTask(deleting.id);
                setDeleting(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
