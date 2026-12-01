"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { compressImage } from "@/components/editor/compress-image";
import { apiFetch, toErrorMessage } from "@/lib/client-api";
import { invalidateReflections } from "@/lib/queries";
import type { Reflection, ReflectionKind, ReflectionTag } from "@/lib/types";
import { IMAGE_MIME_TYPES } from "@/lib/validators";

export const IMAGE_TYPES = new Set<string>(IMAGE_MIME_TYPES);
export const MAX_IMAGES = 4;

export type ReflectionInput = {
  date: string;
  tagId: string;
  title: string;
  note: string;
  why: string;
  learned: string;
  nextTime: string;
};

/** A photo chosen in the form but not uploaded yet. */
export type PendingImage = { key: string; dataURL: string; mimeType: string };

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Couldn't read the image"));
    reader.readAsDataURL(file);
  });
}

let pendingKey = 0;

/** Reads and shrinks a chosen photo, ready to upload on save. */
export async function preparePhoto(file: File): Promise<PendingImage> {
  if (!IMAGE_TYPES.has(file.type)) throw new Error("Only images can be added");
  const { dataURL, mimeType } = await compressImage(
    await readAsDataUrl(file),
    file.type,
  );
  return { key: `pending-${++pendingKey}`, dataURL, mimeType };
}

export const KIND_LABELS: Record<ReflectionKind, string> = {
  gratitude: "Gratitude",
  good: "Good thing (asks why it happened)",
  bad: "Bad thing",
  mistake: "Mistake (asks for the lesson)",
  other: "Other",
};

export function useReflectionActions() {
  const queryClient = useQueryClient();

  return useMemo(() => {
    const refresh = () => invalidateReflections(queryClient);

    async function run<T>(
      failure: string,
      request: () => Promise<T>,
    ): Promise<T | undefined> {
      try {
        return await request();
      } catch (error) {
        toast.error(`${failure}: ${toErrorMessage(error)}`);
        return undefined;
      } finally {
        void refresh();
      }
    }

    return {
      /**
       * Creates or updates a reflection, then uploads new photos one at a
       * time and removes the ones taken off. Returns false on failure.
       */
      save: (
        id: string | null,
        input: ReflectionInput,
        photos: { added: PendingImage[]; removed: string[] },
      ) =>
        run("Couldn't save the reflection", async () => {
          const saved = await apiFetch<Reflection>(
            id ? `/api/reflections/${id}` : "/api/reflections",
            { method: id ? "PATCH" : "POST", json: input },
          );
          for (const imageId of photos.removed) {
            await apiFetch(`/api/reflections/${saved.id}/images/${imageId}`, {
              method: "DELETE",
            });
          }
          for (const photo of photos.added) {
            await apiFetch(`/api/reflections/${saved.id}/images`, {
              method: "POST",
              json: { mimeType: photo.mimeType, dataURL: photo.dataURL },
            });
          }
          return true;
        }).then(Boolean),

      remove: (id: string) =>
        run("Couldn't delete the reflection", () =>
          apiFetch(`/api/reflections/${id}`, { method: "DELETE" }),
        ),

      /** Marks a mistake as having happened again on `date`. */
      happenedAgain: (reflection: Reflection, date: string) =>
        run("Couldn't save that", () =>
          apiFetch(`/api/reflections/${reflection.id}`, {
            method: "PATCH",
            json: { repeats: [...reflection.repeats, date] },
          }),
        ).then(() => toast.success("Noted. Worth rereading what you learned.")),

      undoAgain: (reflection: Reflection) =>
        run("Couldn't save that", () =>
          apiFetch(`/api/reflections/${reflection.id}`, {
            method: "PATCH",
            json: { repeats: reflection.repeats.slice(0, -1) },
          }),
        ),

      createTag: (input: Pick<ReflectionTag, "name" | "emoji" | "kind">) =>
        run("Couldn't add the tag", () =>
          apiFetch<ReflectionTag>("/api/reflections/tags", {
            method: "POST",
            json: input,
          }),
        ),

      updateTag: (
        id: string,
        patch: Partial<Pick<ReflectionTag, "name" | "emoji" | "kind">>,
      ) =>
        run("Couldn't save the tag", () =>
          apiFetch(`/api/reflections/tags/${id}`, {
            method: "PATCH",
            json: patch,
          }),
        ),

      deleteTag: (id: string) =>
        run("Couldn't delete the tag", () =>
          apiFetch(`/api/reflections/tags/${id}`, { method: "DELETE" }),
        ),
    };
  }, [queryClient]);
}
