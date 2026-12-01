"use client";

import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { ActivityDay } from "@/lib/activity";
import { apiFetch, WRITE_EVENT } from "@/lib/client-api";

export function activityQuery(from: string, to: string) {
  return queryOptions({
    queryKey: ["activity", from, to],
    queryFn: () =>
      apiFetch<ActivityDay[]>(`/api/activity?from=${from}&to=${to}`),
  });
}

/**
 * Activity for a range, refreshed shortly after any write in the app, so
 * today's square fills in as you work.
 */
export function useActivity(from: string | null, to: string | null) {
  const queryClient = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onWrite = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => void queryClient.invalidateQueries({ queryKey: ["activity"] }),
        2000,
      );
    };
    window.addEventListener(WRITE_EVENT, onWrite);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(WRITE_EVENT, onWrite);
    };
  }, [queryClient]);

  const query = useQuery({
    ...activityQuery(from ?? "", to ?? ""),
    enabled: Boolean(from && to),
  });
  const byDate = new Map((query.data ?? []).map((d) => [d.date, d.kinds]));
  return { ...query, byDate };
}
