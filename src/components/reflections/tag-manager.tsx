"use client";

import { Trash2 } from "lucide-react";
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
import {
  REFLECTION_KINDS,
  type ReflectionKind,
  type ReflectionTag,
} from "@/lib/types";
import { KIND_LABELS, useReflectionActions } from "./use-reflections";

type Draft = { name: string; emoji: string; kind: ReflectionKind };

function TagFields({
  draft,
  onChange,
  label,
}: {
  draft: Draft;
  onChange: (draft: Draft) => void;
  label: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
      <Input
        aria-label={`${label} emoji`}
        value={draft.emoji}
        maxLength={16}
        placeholder="🙂"
        onChange={(e) => onChange({ ...draft, emoji: e.target.value })}
        className="w-12 text-center"
      />
      <Input
        aria-label={`${label} name`}
        value={draft.name}
        maxLength={40}
        placeholder="Tag name"
        onChange={(e) => onChange({ ...draft, name: e.target.value })}
        className="min-w-0 flex-1 basis-32"
      />
      <Select
        value={draft.kind}
        onValueChange={(v) => onChange({ ...draft, kind: v as ReflectionKind })}
      >
        <SelectTrigger className="w-full" aria-label={`${label} asks for`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {REFLECTION_KINDS.map((k) => (
            <SelectItem key={k} value={k}>
              {KIND_LABELS[k]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function TagRow({
  tag,
  onDelete,
}: {
  tag: ReflectionTag;
  onDelete: () => void;
}) {
  const actions = useReflectionActions();
  const [draft, setDraft] = useState<Draft>({
    name: tag.name,
    emoji: tag.emoji,
    kind: tag.kind,
  });
  const changed =
    draft.name !== tag.name ||
    draft.emoji !== tag.emoji ||
    draft.kind !== tag.kind;

  return (
    <li className="flex items-start gap-1.5 border-b pb-3">
      <TagFields draft={draft} onChange={setDraft} label={tag.name} />
      <div className="flex flex-col gap-1">
        <Button
          size="sm"
          variant={changed ? "default" : "outline"}
          disabled={!changed || !draft.name.trim()}
          onClick={() => void actions.updateTag(tag.id, draft)}
        >
          Save
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Delete ${tag.name}`}
          onClick={onDelete}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}

/** Add, rename and remove reflection tags. */
export function TagManager({
  tags,
  open,
  onOpenChange,
}: {
  tags: ReflectionTag[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const actions = useReflectionActions();
  const [draft, setDraft] = useState<Draft>({
    name: "",
    emoji: "",
    kind: "other",
  });
  const [deleting, setDeleting] = useState<ReflectionTag | null>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Reflection tags</DialogTitle>
          <DialogDescription>
            &ldquo;Asks for&rdquo; decides the extra questions: good things ask
            why they happened, mistakes ask for the lesson.
          </DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-3">
          {tags.map((tag) => (
            <TagRow
              key={`${tag.id}-${tag.name}-${tag.emoji}-${tag.kind}`}
              tag={tag}
              onDelete={() => setDeleting(tag)}
            />
          ))}
        </ul>
        <form
          className="flex items-start gap-1.5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!draft.name.trim()) return;
            const made = await actions.createTag(draft);
            if (made) setDraft({ name: "", emoji: "", kind: "other" });
          }}
        >
          <TagFields draft={draft} onChange={setDraft} label="New tag" />
          <Button type="submit" size="sm" disabled={!draft.name.trim()}>
            Add
          </Button>
        </form>
      </DialogContent>
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.count
                ? `Its ${deleting.count} reflection${deleting.count === 1 ? "" : "s"} will be deleted too, photos included. This can't be undone.`
                : "No reflections use it."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => deleting && void actions.deleteTag(deleting.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
