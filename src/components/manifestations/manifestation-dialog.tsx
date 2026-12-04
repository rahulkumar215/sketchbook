"use client";

import { ImagePlus, Star, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { preparePhoto } from "@/components/images/prepare-photo";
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
import {
  formatDate,
  HORIZONS,
  resolveHorizon,
  timeLeft,
  type Horizon,
} from "@/lib/manifestations/horizon";
import type { Manifestation } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  MAX_IMAGES,
  useManifestationActions,
  type FormImage,
  type ManifestationInput,
} from "./use-manifestations";

export function ManifestationDialog({
  existing,
  today,
  onClose,
  afterEdit,
}: {
  /** Editing this one, or adding a new one when null. */
  existing: Manifestation | null;
  today: string;
  onClose: () => void;
  /** After closing by Save or Cancel; not after Delete. */
  afterEdit?: () => void;
}) {
  const actions = useManifestationActions();
  const close = (deleted = false) => {
    onClose();
    if (!deleted) afterEdit?.();
  };
  const [form, setForm] = useState<ManifestationInput>(() => ({
    title: existing?.title ?? "",
    affirmation: existing?.affirmation ?? "",
    notes: existing?.notes ?? "",
    horizon: existing?.horizon ?? "year",
    targetDate: existing ? existing.targetDate : resolveHorizon("year", today),
  }));
  const [images, setImages] = useState<FormImage[]>(
    () =>
      existing?.images.map((img) => ({
        kind: "saved",
        key: img.id,
        id: img.id,
        url: img.url,
      })) ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const set = <K extends keyof ManifestationInput>(
    key: K,
    value: ManifestationInput[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  // Only a click re-resolves the date: editing a "This year" goal next year
  // keeps the year it was set for.
  function pickHorizon(horizon: Horizon) {
    setForm((f) => ({
      ...f,
      horizon,
      targetDate:
        horizon === "custom"
          ? (f.targetDate ?? resolveHorizon("month", today))
          : resolveHorizon(horizon, today),
    }));
  }

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    const room = MAX_IMAGES - images.length;
    const chosen = [...files].slice(0, room);
    if (files.length > room) toast.info(`Up to ${MAX_IMAGES} images each`);
    try {
      const prepared = await Promise.all(chosen.map(preparePhoto));
      setImages((list) => [
        ...list,
        ...prepared.map((p) => ({ kind: "pending" as const, ...p })),
      ]);
    } catch (e) {
      toast.error(toErrorMessage(e));
    }
  }

  const makeCover = (key: string) =>
    setImages((list) => [
      ...list.filter((img) => img.key === key),
      ...list.filter((img) => img.key !== key),
    ]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return setError("Give it a short title");
    if (form.horizon !== "someday" && !form.targetDate) {
      return setError("Pick a date, or choose Someday");
    }
    setError(null);
    setSaving(true);
    const ok = await actions.save(existing, form, images);
    setSaving(false);
    if (ok) close();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>
              {existing ? "Edit manifestation" : "New manifestation"}
            </DialogTitle>
            <DialogDescription>
              Picture it clearly: what it looks like, and when.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              Images{" "}
              <span className="font-normal text-muted-foreground">
                ({images.length}/{MAX_IMAGES}) · the first is the cover
              </span>
            </span>
            <div className="grid grid-cols-4 gap-2">
              {images.map((img, i) => (
                <div
                  key={img.key}
                  className={cn(
                    "relative aspect-square overflow-hidden border",
                    i === 0 && "ring-2 ring-primary",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- our own API or a local preview */}
                  <img
                    src={img.kind === "saved" ? img.url : img.dataURL}
                    alt=""
                    className="size-full object-cover"
                  />
                  {i > 0 ? (
                    <button
                      type="button"
                      onClick={() => makeCover(img.key)}
                      aria-label="Make this the cover"
                      title="Make this the cover"
                      className="absolute top-0.5 left-0.5 flex size-6 items-center justify-center bg-background/90 hover:bg-background"
                    >
                      <Star className="size-3.5" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      setImages((list) => list.filter((x) => x.key !== img.key))
                    }
                    aria-label="Remove image"
                    className="absolute top-0.5 right-0.5 flex size-6 items-center justify-center bg-background/90 hover:bg-background"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              {images.length < MAX_IMAGES ? (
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

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="m-title">What do you want?</Label>
            <Input
              id="m-title"
              value={form.title}
              maxLength={200}
              placeholder="A home by the sea, a trip to Japan…"
              onChange={(e) => set("title", e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="m-affirmation">
              Affirmation{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Input
              id="m-affirmation"
              value={form.affirmation}
              maxLength={300}
              placeholder="Say it as if it's already true: I wake up to the sea"
              onChange={(e) => set("affirmation", e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium" id="m-when">
              By when?
            </span>
            <div
              role="radiogroup"
              aria-labelledby="m-when"
              className="flex flex-wrap gap-1.5"
            >
              {HORIZONS.map((h) => (
                <button
                  key={h.key}
                  type="button"
                  role="radio"
                  aria-checked={form.horizon === h.key}
                  onClick={() => pickHorizon(h.key)}
                  className={cn(
                    "border px-2.5 py-1 text-sm transition-colors hover:bg-accent",
                    form.horizon === h.key &&
                      "border-primary bg-primary text-primary-foreground hover:bg-primary",
                  )}
                >
                  {h.label}
                </button>
              ))}
            </div>
            {form.horizon === "custom" ? (
              <Input
                type="date"
                aria-label="Target date"
                value={form.targetDate ?? ""}
                min={today}
                onChange={(e) => set("targetDate", e.target.value || null)}
                className="w-fit"
              />
            ) : null}
            <span className="text-xs text-muted-foreground">
              {form.targetDate
                ? `By ${formatDate(form.targetDate)} · ${timeLeft(form.targetDate, today)}`
                : "No date: it stays under Someday"}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="m-notes">Description and thoughts</Label>
            <Textarea
              id="m-notes"
              value={form.notes}
              rows={5}
              placeholder="What it looks and feels like, why it matters, what you'll do to get there…"
              onChange={(e) => set("notes", e.target.value)}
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
              <AlertDialogTitle>Delete “{existing.title}”?</AlertDialogTitle>
              <AlertDialogDescription>
                Its images and notes go too, and this can&apos;t be undone. To
                keep it but take it off the board, use Let go instead.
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
