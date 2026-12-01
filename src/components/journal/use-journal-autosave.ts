"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, toErrorMessage } from "@/lib/client-api";
import {
  invalidateJournalCards,
  libraryQuery,
  usageQuery,
} from "@/lib/queries";

export type SaveStatus = "saved" | "pending" | "saving" | "error";

const DEBOUNCE_MS = 1500;

/**
 * Saves a journal page ~1.5 s after the last edit, like drawings. A failed
 * save keeps the latest document and retries on the next edit or on flush.
 */
export function useJournalAutosave(key: string) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<unknown[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef<Promise<void> | null>(null);

  const save = useCallback(
    async (content: unknown[]) => {
      setStatus("saving");
      try {
        await apiFetch(`/api/journal/${key}`, {
          method: "PUT",
          json: { content },
        });
        // The storage meter and usage page now differ. Nothing is fetched
        // here: they refetch when next shown.
        for (const { queryKey } of [libraryQuery, usageQuery]) {
          void queryClient.invalidateQueries({ queryKey });
        }
        void invalidateJournalCards(queryClient);
        setError(null);
        setStatus(pending.current ? "pending" : "saved");
      } catch (e) {
        pending.current ??= content;
        setError(toErrorMessage(e));
        setStatus("error");
      }
    },
    [key, queryClient],
  );

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (inFlight.current) await inFlight.current;
    const content = pending.current;
    if (!content) return;
    pending.current = null;
    inFlight.current = save(content);
    await inFlight.current;
    inFlight.current = null;
  }, [save]);

  const onChange = useCallback(
    (content: unknown[]) => {
      pending.current = content;
      setStatus("pending");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [flush],
  );

  useEffect(() => {
    const unsaved = (e: BeforeUnloadEvent) => {
      if (pending.current || inFlight.current) e.preventDefault();
    };
    const hidden = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    window.addEventListener("beforeunload", unsaved);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("beforeunload", unsaved);
      document.removeEventListener("visibilitychange", hidden);
      void flush(); // moving to another page in the app: save what's left
    };
  }, [flush]);

  return { status, error, onChange, flush };
}
