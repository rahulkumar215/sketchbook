"use client";

import { useState, type FormEvent } from "react";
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
import type { Manifestation } from "@/lib/types";
import { useManifestationActions } from "./use-manifestations";

/** Marks one achieved, with the day and a note on how it came about. */
export function AchieveDialog({
  m,
  today,
  onClose,
}: {
  m: Manifestation;
  today: string;
  onClose: () => void;
}) {
  const actions = useManifestationActions();
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const ok = await actions.achieve(m, date || today, note.trim());
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>It came true</DialogTitle>
            <DialogDescription>{m.title}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="achieved-on">When?</Label>
            <Input
              id="achieved-on"
              type="date"
              value={date}
              max={today}
              onChange={(e) => setDate(e.target.value)}
              className="w-fit"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="achieved-note">
              How did it happen?{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Textarea
              id="achieved-note"
              value={note}
              rows={4}
              placeholder="What led to it, and how it feels now"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Mark achieved"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
