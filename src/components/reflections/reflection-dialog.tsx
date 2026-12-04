"use client";

import { ImagePlus, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toErrorMessage } from "@/lib/client-api";
import type { Reflection, ReflectionTag } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  MAX_IMAGES,
  preparePhoto,
  useReflectionActions,
  type PendingImage,
  type ReflectionInput,
} from "./use-reflections";

export type ReflectionDialogState = {
  /** Editing this one, or adding a new one when absent. */
  reflection?: Reflection;
  tagId?: string;
  date: string;
  /** After closing by Save or Cancel; not after Delete. */
  afterEdit?: () => void;
};

/** "🙏 Grateful for", or just the name when there's no emoji. */
export const tagLabel = (tag: Pick<ReflectionTag, "emoji" | "name">) =>
  tag.emoji ? `${tag.emoji} ${tag.name}` : tag.name;

/** Placeholder prompts that suit each kind of tag. */
const TITLE_HINT: Record<ReflectionTag["kind"], string> = {
  gratitude: "Who or what are you grateful for?",
  good: "What went well?",
  bad: "What went wrong?",
  mistake: "What was the mistake?",
  other: "What happened?",
};

export function ReflectionDialog({
  state,
  tags,
  onClose,
}: {
  state: ReflectionDialogState;
  tags: ReflectionTag[];
  onClose: () => void;
}) {
  const actions = useReflectionActions();
  const existing = state.reflection;
  const close = (deleted = false) => {
    onClose();
    if (!deleted) state.afterEdit?.();
  };
  const [form, setForm] = useState<ReflectionInput>(() => ({
    date: existing?.date ?? state.date,
    tagId: existing?.tagId ?? state.tagId ?? tags[0]?.id ?? "",
    title: existing?.title ?? "",
    note: existing?.note ?? "",
    why: existing?.why ?? "",
    learned: existing?.learned ?? "",
    nextTime: existing?.nextTime ?? "",
  }));
  const [kept, setKept] = useState(existing?.images ?? []);
  const [added, setAdded] = useState<PendingImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const tag = tags.find((t) => t.id === form.tagId);
  const kind = tag?.kind ?? "other";
  const photoCount = kept.length + added.length;
  const set = <K extends keyof ReflectionInput>(
    key: K,
    value: ReflectionInput[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    const room = MAX_IMAGES - photoCount;
    const chosen = [...files].slice(0, room);
    if (files.length > room) {
      toast.info(`Up to ${MAX_IMAGES} photos per reflection`);
    }
    try {
      const prepared = await Promise.all(chosen.map(preparePhoto));
      setAdded((a) => [...a, ...prepared]);
    } catch (e) {
      toast.error(toErrorMessage(e));
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.tagId) return setError("Pick a tag");
    if (!form.title.trim()) return setError("Give it a short title");
    setError(null);
    setSaving(true);
    // Only send the fields this tag's kind uses; others keep what they had.
    const ok = await actions.save(existing?.id ?? null, form, {
      added,
      removed: (existing?.images ?? [])
        .filter((img) => !kept.some((k) => k.id === img.id))
        .map((img) => img.id),
    });
    setSaving(false);
    if (ok) close();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>
              {existing ? "Edit reflection" : "New reflection"}
            </DialogTitle>
            <DialogDescription>
              Write it down while you remember it. A line is enough.
            </DialogDescription>
          </DialogHeader>

          <div
            role="radiogroup"
            aria-label="Tag"
            className="flex flex-wrap gap-1.5"
          >
            {tags.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={t.id === form.tagId}
                onClick={() => set("tagId", t.id)}
                className={cn(
                  "border px-2.5 py-1 text-sm transition-colors hover:bg-accent",
                  t.id === form.tagId &&
                    "border-primary bg-primary text-primary-foreground hover:bg-primary",
                )}
              >
                {tagLabel(t)}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="reflection-title">Title</Label>
            <Input
              id="reflection-title"
              value={form.title}
              maxLength={200}
              placeholder={TITLE_HINT[kind]}
              onChange={(e) => set("title", e.target.value)}
              autoFocus={!existing}
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="reflection-note">A little more (optional)</Label>
            <Textarea
              id="reflection-note"
              value={form.note}
              maxLength={5000}
              rows={3}
              onChange={(e) => set("note", e.target.value)}
            />
          </div>

          {kind === "good" || kind === "gratitude" ? (
            <div className="flex flex-col gap-1">
              <Label htmlFor="reflection-why">
                Why did it happen? (optional)
              </Label>
              <Input
                id="reflection-why"
                value={form.why}
                maxLength={5000}
                placeholder="So you can make it happen again"
                onChange={(e) => set("why", e.target.value)}
              />
            </div>
          ) : null}

          {kind === "mistake" ? (
            <>
              <div className="flex flex-col gap-1">
                <Label htmlFor="reflection-learned">What I learned</Label>
                <Input
                  id="reflection-learned"
                  value={form.learned}
                  maxLength={5000}
                  onChange={(e) => set("learned", e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="reflection-next">Next time I&apos;ll…</Label>
                <Input
                  id="reflection-next"
                  value={form.nextTime}
                  maxLength={5000}
                  onChange={(e) => set("nextTime", e.target.value)}
                />
              </div>
            </>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              Photos{" "}
              <span className="font-normal text-muted-foreground">
                ({photoCount}/{MAX_IMAGES})
              </span>
            </span>
            <div className="grid grid-cols-4 gap-2">
              {kept.map((img) => (
                <Thumb
                  key={img.id}
                  src={img.url}
                  onRemove={() =>
                    setKept((k) => k.filter((x) => x.id !== img.id))
                  }
                />
              ))}
              {added.map((img) => (
                <Thumb
                  key={img.key}
                  src={img.dataURL}
                  onRemove={() =>
                    setAdded((a) => a.filter((x) => x.key !== img.key))
                  }
                />
              ))}
              {photoCount < MAX_IMAGES ? (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="flex aspect-square flex-col items-center justify-center gap-1 border border-dashed text-[11px] text-muted-foreground hover:bg-accent"
                >
                  <ImagePlus className="size-4" aria-hidden />
                  Add
                </button>
              ) : null}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                void addPhotos(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="reflection-date">Day</Label>
            <Input
              id="reflection-date"
              type="date"
              value={form.date}
              onChange={(e) => e.target.value && set("date", e.target.value)}
              className="w-fit"
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter className="flex-row justify-between sm:justify-between">
            {existing ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => close()}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
      {existing ? (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this reflection?</AlertDialogTitle>
              <AlertDialogDescription>
                &ldquo;{existing.title}&rdquo; and its photos will be deleted.
                This can&apos;t be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={async () => {
                  await actions.remove(existing.id);
                  close(true);
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </Dialog>
  );
}

function Thumb({ src, onRemove }: { src: string; onRemove: () => void }) {
  return (
    <div className="relative aspect-square overflow-hidden border">
      {/* eslint-disable-next-line @next/next/no-img-element -- our own API or a local preview */}
      <img src={src} alt="" className="size-full object-cover" />
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove photo"
        className="absolute top-0.5 right-0.5 flex size-6 items-center justify-center bg-background/90 hover:bg-background"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
