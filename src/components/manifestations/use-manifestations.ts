"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import type { PendingImage } from "@/components/images/prepare-photo";
import { apiFetch, toErrorMessage } from "@/lib/client-api";
import type { Horizon } from "@/lib/manifestations/horizon";
import { invalidateManifestations } from "@/lib/queries";
import type { Manifestation } from "@/lib/types";

export const MAX_IMAGES = 8;

export type ManifestationInput = {
  title: string;
  affirmation: string;
  notes: string;
  horizon: Horizon;
  targetDate: string | null;
};

/** One picture in the form: already saved, or chosen and not uploaded yet. */
export type FormImage =
  | { kind: "saved"; key: string; id: string; url: string }
  | ({ kind: "pending" } & PendingImage);

export function useManifestationActions() {
  const queryClient = useQueryClient();

  return useMemo(() => {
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
        // Wait for the refetch, so whatever opens next sees the change.
        await invalidateManifestations(queryClient);
      }
    }

    const patch = (id: string, json: Record<string, unknown>) =>
      apiFetch<Manifestation>(`/api/manifestations/${id}`, {
        method: "PATCH",
        json,
      });

    return {
      /**
       * Creates or updates one, removes the pictures taken off, uploads the
       * new ones one at a time, then saves the order (the first is the cover).
       */
      save: (
        existing: Manifestation | null,
        input: ManifestationInput,
        images: FormImage[],
      ) =>
        run("Couldn't save it", async () => {
          const saved = existing
            ? await patch(existing.id, input)
            : await apiFetch<Manifestation>("/api/manifestations", {
                method: "POST",
                json: input,
              });
          const keep = new Set(
            images.flatMap((img) => (img.kind === "saved" ? [img.id] : [])),
          );
          for (const old of existing?.images ?? []) {
            if (keep.has(old.id)) continue;
            await apiFetch(`/api/manifestations/${saved.id}/images/${old.id}`, {
              method: "DELETE",
            });
          }
          const order: string[] = [];
          for (const img of images) {
            if (img.kind === "saved") {
              order.push(img.id);
              continue;
            }
            const uploaded = await apiFetch<{ id: string }>(
              `/api/manifestations/${saved.id}/images`,
              {
                method: "POST",
                json: { mimeType: img.mimeType, dataURL: img.dataURL },
              },
            );
            order.push(uploaded.id);
          }
          if (order.length > 1) await patch(saved.id, { imageOrder: order });
          return true;
        }).then(Boolean),

      achieve: (m: Manifestation, achievedAt: string, achievedNote: string) =>
        run("Couldn't save that", () =>
          patch(m.id, { status: "achieved", achievedAt, achievedNote }),
        ).then((saved) => {
          if (saved) toast.success("It came true. Well done.");
          return Boolean(saved);
        }),

      release: (m: Manifestation) =>
        run("Couldn't save that", () =>
          patch(m.id, { status: "released" }),
        ).then((saved) => {
          if (!saved) return;
          toast("Let go. It's kept under Let go.", {
            action: {
              label: "Undo",
              onClick: () =>
                void run("Couldn't undo", () =>
                  patch(m.id, { status: "active" }),
                ),
            },
          });
        }),

      /** Puts an achieved or released one back on the board. */
      reopen: (m: Manifestation) =>
        run("Couldn't save that", () => patch(m.id, { status: "active" })),

      remove: (id: string) =>
        run("Couldn't delete it", () =>
          apiFetch(`/api/manifestations/${id}`, { method: "DELETE" }),
        ),
    };
  }, [queryClient]);
}
