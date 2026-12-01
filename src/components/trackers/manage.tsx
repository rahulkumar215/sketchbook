"use client";

import { Pause, Play, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ExpenseCategory, Tracker, TrackerDirection } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTrackerActions, type TrackerInput } from "./use-trackers";

function ConfirmDelete({
  title,
  description,
  open,
  onCancel,
  onConfirm,
}: {
  title: string;
  description: string;
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Shell({
  title,
  description,
  open,
  onOpenChange,
  children,
}: {
  title: string;
  description: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Categories ---------------- */

type CategoryDraft = { name: string; emoji: string };

function CategoryFields({
  draft,
  onChange,
  label,
}: {
  draft: CategoryDraft;
  onChange: (d: CategoryDraft) => void;
  label: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 gap-1.5">
      <Input
        aria-label={`${label} emoji`}
        value={draft.emoji}
        maxLength={16}
        placeholder="🙂"
        onChange={(e) => onChange({ ...draft, emoji: e.target.value })}
        className="w-12 shrink-0 text-center"
      />
      <Input
        aria-label={`${label} name`}
        value={draft.name}
        maxLength={40}
        placeholder="Category name"
        onChange={(e) => onChange({ ...draft, name: e.target.value })}
        className="min-w-0 flex-1"
      />
    </div>
  );
}

function CategoryRow({
  category,
  onDelete,
}: {
  category: ExpenseCategory;
  onDelete: () => void;
}) {
  const actions = useTrackerActions();
  const [draft, setDraft] = useState<CategoryDraft>({
    name: category.name,
    emoji: category.emoji,
  });
  const changed =
    draft.name !== category.name || draft.emoji !== category.emoji;
  return (
    <li className="flex items-center gap-1.5">
      <CategoryFields draft={draft} onChange={setDraft} label={category.name} />
      <Button
        size="sm"
        variant={changed ? "default" : "outline"}
        disabled={!changed || !draft.name.trim()}
        onClick={() => void actions.updateCategory(category.id, draft)}
      >
        Save
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Delete ${category.name}`}
        onClick={onDelete}
        className="text-muted-foreground hover:text-destructive"
      >
        <Trash2 />
      </Button>
    </li>
  );
}

export function ManageCategories({
  categories,
  open,
  onOpenChange,
}: {
  categories: ExpenseCategory[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const actions = useTrackerActions();
  const [draft, setDraft] = useState<CategoryDraft>({ name: "", emoji: "" });
  const [deleting, setDeleting] = useState<ExpenseCategory | null>(null);

  return (
    <Shell
      title="Spending categories"
      description="Rename them, add your own, or remove ones you don't use."
      open={open}
      onOpenChange={onOpenChange}
    >
      <ul className="flex flex-col gap-2">
        {categories.map((c) => (
          <CategoryRow
            key={`${c.id}-${c.name}-${c.emoji}`}
            category={c}
            onDelete={() => setDeleting(c)}
          />
        ))}
      </ul>
      <form
        className="flex items-center gap-1.5 border-t pt-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!draft.name.trim()) return;
          if (await actions.createCategory(draft)) {
            setDraft({ name: "", emoji: "" });
          }
        }}
      >
        <CategoryFields
          draft={draft}
          onChange={setDraft}
          label="New category"
        />
        <Button type="submit" size="sm" disabled={!draft.name.trim()}>
          Add
        </Button>
      </form>
      <ConfirmDelete
        open={deleting !== null}
        title={`Delete “${deleting?.name}”?`}
        description={
          deleting?.count
            ? `Its ${deleting.count} expense${deleting.count === 1 ? "" : "s"} will be deleted too. This can't be undone.`
            : "No expenses use it."
        }
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && void actions.deleteCategory(deleting.id)}
      />
    </Shell>
  );
}

/* ---------------- Trackers ---------------- */

type TrackerDraft = {
  name: string;
  emoji: string;
  unit: string;
  goal: string;
  direction: TrackerDirection;
};

const toDraft = (t?: Tracker): TrackerDraft => ({
  name: t?.name ?? "",
  emoji: t?.emoji ?? "",
  unit: t?.unit ?? "",
  goal: t?.goal === null || t?.goal === undefined ? "" : String(t.goal),
  direction: t?.direction ?? "at_least",
});

/** The draft as an API input, or an error message. */
function toInput(draft: TrackerDraft): TrackerInput | string {
  if (!draft.name.trim()) return "Give the tracker a name";
  const goal = draft.goal.trim() === "" ? null : Number(draft.goal);
  if (goal !== null && (!Number.isFinite(goal) || goal < 0)) {
    return "The goal must be a number, like 8";
  }
  return {
    name: draft.name.trim(),
    emoji: draft.emoji.trim(),
    unit: draft.unit.trim(),
    goal,
    direction: draft.direction,
  };
}

function TrackerFields({
  draft,
  onChange,
  label,
}: {
  draft: TrackerDraft;
  onChange: (d: TrackerDraft) => void;
  label: string;
}) {
  return (
    <div className="grid grid-cols-[3rem_minmax(0,1fr)_5rem] gap-1.5">
      <Input
        aria-label={`${label} emoji`}
        value={draft.emoji}
        maxLength={16}
        placeholder="🙂"
        onChange={(e) => onChange({ ...draft, emoji: e.target.value })}
        className="text-center"
      />
      <Input
        aria-label={`${label} name`}
        value={draft.name}
        maxLength={40}
        placeholder="Name, like Steps"
        onChange={(e) => onChange({ ...draft, name: e.target.value })}
      />
      <Input
        aria-label={`${label} unit`}
        value={draft.unit}
        maxLength={20}
        placeholder="Unit"
        onChange={(e) => onChange({ ...draft, unit: e.target.value })}
      />
      <Select
        value={draft.direction}
        onValueChange={(v) =>
          onChange({ ...draft, direction: v as TrackerDirection })
        }
      >
        <SelectTrigger
          className="col-span-2 w-full"
          aria-label={`${label} goal type`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="at_least">Goal: at least</SelectItem>
          <SelectItem value="at_most">Goal: at most</SelectItem>
        </SelectContent>
      </Select>
      <Input
        aria-label={`${label} goal`}
        inputMode="decimal"
        value={draft.goal}
        placeholder="No goal"
        onChange={(e) => onChange({ ...draft, goal: e.target.value })}
        className="tabular-nums"
      />
    </div>
  );
}

function TrackerRow({
  tracker,
  onDelete,
}: {
  tracker: Tracker;
  onDelete: () => void;
}) {
  const actions = useTrackerActions();
  const [draft, setDraft] = useState(() => toDraft(tracker));
  const [error, setError] = useState<string | null>(null);
  const changed = JSON.stringify(draft) !== JSON.stringify(toDraft(tracker));

  return (
    <li
      className={cn(
        "flex flex-col gap-1.5 border-b pb-3",
        tracker.archived && "opacity-60",
      )}
    >
      <TrackerFields draft={draft} onChange={setDraft} label={tracker.name} />
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-1">
        {tracker.archived ? (
          <span className="text-[11px] text-muted-foreground">Paused</span>
        ) : null}
        <Button
          size="xs"
          variant="ghost"
          className="ml-auto"
          onClick={() =>
            void actions.updateTracker(tracker.id, {
              archived: !tracker.archived,
            })
          }
        >
          {tracker.archived ? <Play /> : <Pause />}
          {tracker.archived ? "Resume" : "Pause"}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          onClick={onDelete}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 /> Delete
        </Button>
        <Button
          size="xs"
          variant={changed ? "default" : "outline"}
          disabled={!changed}
          onClick={() => {
            const input = toInput(draft);
            if (typeof input === "string") return setError(input);
            setError(null);
            void actions.updateTracker(tracker.id, input);
          }}
        >
          Save
        </Button>
      </div>
    </li>
  );
}

export function ManageTrackers({
  trackers,
  open,
  onOpenChange,
}: {
  trackers: Tracker[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const actions = useTrackerActions();
  const [draft, setDraft] = useState(() => toDraft());
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Tracker | null>(null);

  return (
    <Shell
      title="Daily number trackers"
      description="Anything you log once a day as a number. Pause one to hide it from day pages without losing its history."
      open={open}
      onOpenChange={onOpenChange}
    >
      <ul className="flex flex-col gap-3">
        {trackers.map((t) => (
          <TrackerRow
            key={JSON.stringify(t)}
            tracker={t}
            onDelete={() => setDeleting(t)}
          />
        ))}
      </ul>
      <form
        className="flex flex-col gap-1.5"
        onSubmit={async (e) => {
          e.preventDefault();
          const input = toInput(draft);
          if (typeof input === "string") return setError(input);
          setError(null);
          if (await actions.createTracker(input)) setDraft(toDraft());
        }}
      >
        <span className="text-sm font-medium">New tracker</span>
        <TrackerFields draft={draft} onChange={setDraft} label="New tracker" />
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="sm" className="self-end">
          Add tracker
        </Button>
      </form>
      <ConfirmDelete
        open={deleting !== null}
        title={`Delete “${deleting?.name}”?`}
        description="Everything logged in it will be deleted. Pause it instead to keep the history. This can't be undone."
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && void actions.deleteTracker(deleting.id)}
      />
    </Shell>
  );
}
