import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/client-api";
import type { ManifestationStatus } from "@/lib/manifestations/horizon";
import type {
  BoardMention,
  AddedShapeLibrary,
  DrawingScene,
  DaySignal,
  GalleryImage,
  JournalCard,
  JournalDoc,
  JournalTemplate,
  LibraryData,
  Manifestation,
  PlannerDay,
  PlannerList,
  PlannerTask,
  UsageData,
  Expense,
  ExpenseCategory,
  Reflection,
  ReflectionTag,
  TimeEntry,
  Tracker,
  TrackerEntry,
} from "@/lib/types";

/** Every read the app makes, keyed in one place. */

/** Folders + drawing summaries + storage size: sidebar and library. */
export const libraryQuery = queryOptions({
  queryKey: ["library"],
  queryFn: () => apiFetch<LibraryData>("/api/library"),
  // The sidebar and grid have no inline error state.
  meta: { errorMessage: "Couldn't load your drawings" },
});

export const imagesQuery = queryOptions({
  queryKey: ["images"],
  queryFn: () => apiFetch<GalleryImage[]>("/api/images"),
});

export const usageQuery = queryOptions({
  queryKey: ["usage"],
  queryFn: () => apiFetch<UsageData>("/api/usage"),
});

export const shapeLibrariesQuery = queryOptions({
  queryKey: ["shape-libraries"],
  queryFn: () => apiFetch<AddedShapeLibrary[]>("/api/shape-libraries"),
});

/**
 * One drawing's scene, for the editor. Loaded once per open and never
 * refetched: Excalidraw owns the scene after load, and autosave writes it
 * back. gcTime 0 drops it on close, so the next open is always fresh.
 */
export function drawingQuery(id: string) {
  return queryOptions({
    queryKey: ["drawing", id],
    queryFn: () => apiFetch<DrawingScene>(`/api/drawings/${id}`),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * One journal page, for its editor. Like a drawing: loaded once per open,
 * owned by the editor afterwards, and dropped on close so reopening is fresh.
 */
export function journalQuery(key: string) {
  return queryOptions({
    queryKey: ["journal", key],
    queryFn: () => apiFetch<JournalDoc>(`/api/journal/${key}`),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** Card previews for the days and weeks in a date range. */
export function journalCardsQuery(from: string, to: string) {
  return queryOptions({
    queryKey: ["journal-cards", from, to],
    queryFn: () =>
      apiFetch<JournalCard[]>(`/api/journal?from=${from}&to=${to}`),
  });
}

/** One day's planner. `withOverdue` adds unfinished tasks from earlier days. */
export function plannerDayQuery(date: string, withOverdue: boolean) {
  return queryOptions({
    queryKey: ["planner", "day", date, withOverdue],
    queryFn: () =>
      apiFetch<PlannerDay>(
        `/api/planner/day/${date}${withOverdue ? "?overdue=1" : ""}`,
      ),
  });
}

/** Tasks done and ratings per day, for cards and the heatmap. */
export function daySignalsQuery(from: string, to: string) {
  return queryOptions({
    queryKey: ["planner", "signals", from, to],
    queryFn: () =>
      apiFetch<DaySignal[]>(`/api/planner/signals?from=${from}&to=${to}`),
  });
}

export const plannerListsQuery = queryOptions({
  queryKey: ["planner", "lists"],
  queryFn: () => apiFetch<PlannerList[]>("/api/planner/lists"),
});

/** Every repeating task, paused ones included. */
export const repeatingTasksQuery = queryOptions({
  queryKey: ["planner", "repeating"],
  queryFn: () => apiFetch<PlannerTask[]>("/api/planner/tasks"),
});

/** After any planner write: days, sections and the repeating list. */
export function invalidatePlanner(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: ["planner"] });
}

/** After a journal save: every card view may now be out of date. */
export function invalidateJournalCards(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: ["journal-cards"] });
}

/**
 * After any drawing or folder write: the library, the image gallery (titles,
 * deletions, new images) and usage all derive from drawings. Open screens
 * refetch now; the rest refetch when next shown.
 */
export function invalidateDrawingLists(queryClient: QueryClient) {
  return Promise.all(
    [libraryQuery, imagesQuery, usageQuery].map(({ queryKey }) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}

/** A day's time tracker entries. Under "planner" so planner writes refresh it. */
export function timeEntriesQuery(date: string) {
  return queryOptions({
    queryKey: ["planner", "time", date],
    queryFn: () => apiFetch<TimeEntry[]>(`/api/planner/time?date=${date}`),
  });
}

export const reflectionTagsQuery = queryOptions({
  queryKey: ["reflections", "tags"],
  queryFn: () => apiFetch<ReflectionTag[]>("/api/reflections/tags"),
});

export type ReflectionFilter = {
  date?: string;
  from?: string;
  to?: string;
  tag?: string;
  q?: string;
  lessons?: boolean;
};

export function reflectionsQuery(filter: ReflectionFilter) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    if (value === true) params.set(key, "1");
    else if (typeof value === "string" && value) params.set(key, value);
  }
  return queryOptions({
    queryKey: ["reflections", "list", params.toString()],
    queryFn: () => apiFetch<Reflection[]>(`/api/reflections?${params}`),
  });
}

/** A random good thing or gratitude from before `before`, or null. */
export function randomReflectionQuery(before: string) {
  return queryOptions({
    queryKey: ["reflections", "random", before],
    queryFn: () =>
      apiFetch<Reflection | null>(`/api/reflections/random?before=${before}`),
    staleTime: Infinity,
  });
}

/** After any reflection or tag write. */
export function invalidateReflections(queryClient: QueryClient) {
  return queryClient.invalidateQueries({
    queryKey: ["reflections"],
    // Keep today's "remember this" pick steady while you work.
    predicate: (q) => q.queryKey[1] !== "random",
  });
}

/** Manifestations with one status, or all of them. */
export function manifestationsQuery(status?: ManifestationStatus) {
  return queryOptions({
    queryKey: ["manifestations", status ?? "all"],
    queryFn: () =>
      apiFetch<Manifestation[]>(
        `/api/manifestations${status ? `?status=${status}` : ""}`,
      ),
  });
}

/** After any manifestation or image write. */
export function invalidateManifestations(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: ["manifestations"] });
}

/* Expenses and trackers all live under "trackers", refreshed together. */

export const categoriesQuery = queryOptions({
  queryKey: ["trackers", "categories"],
  queryFn: () => apiFetch<ExpenseCategory[]>("/api/expenses/categories"),
});

export function expensesQuery(from: string, to: string) {
  return queryOptions({
    queryKey: ["trackers", "expenses", from, to],
    queryFn: () => apiFetch<Expense[]>(`/api/expenses?from=${from}&to=${to}`),
  });
}

export const budgetQuery = queryOptions({
  queryKey: ["trackers", "budget"],
  queryFn: () => apiFetch<{ monthly: number | null }>("/api/expenses/budget"),
});

export const trackersQuery = queryOptions({
  queryKey: ["trackers", "list"],
  queryFn: () => apiFetch<Tracker[]>("/api/trackers"),
});

export function trackerEntriesQuery(from: string, to: string) {
  return queryOptions({
    queryKey: ["trackers", "entries", from, to],
    queryFn: () =>
      apiFetch<TrackerEntry[]>(`/api/trackers/entries?from=${from}&to=${to}`),
  });
}

export function invalidateTrackers(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: ["trackers"] });
}

export const templatesQuery = queryOptions({
  queryKey: ["templates"],
  queryFn: () => apiFetch<JournalTemplate[]>("/api/templates"),
});

export const boardMentionsQuery = (drawingId: string) =>
  queryOptions({
    queryKey: ["board-mentions", drawingId],
    queryFn: () =>
      apiFetch<BoardMention[]>(`/api/drawings/${drawingId}/mentions`),
    // Journal edits elsewhere change this; always check on opening a board.
    staleTime: 0,
  });
