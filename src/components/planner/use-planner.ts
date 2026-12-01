"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { apiFetch, toErrorMessage } from "@/lib/client-api";
import type { RepeatRule } from "@/lib/planner/repeat";
import { invalidatePlanner } from "@/lib/queries";
import type {
  DayRating,
  PlannerDay,
  PlannerList,
  PlannerTask,
  TaskStatus,
} from "@/lib/types";

export type TaskInput = {
  listId: string;
  title: string;
  notes: string;
  time: string | null;
  date: string | null;
  repeat: RepeatRule | null;
};

/**
 * Every planner write. Each one refreshes the planner afterwards and toasts
 * on failure; ticking a task also updates the screen before the server
 * answers, and rolls back if it fails.
 */
export function usePlannerActions() {
  const queryClient = useQueryClient();

  return useMemo(() => {
    const refresh = () => invalidatePlanner(queryClient);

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
      createTask: (input: TaskInput) =>
        run("Couldn't add the task", () =>
          apiFetch<PlannerTask>("/api/planner/tasks", {
            method: "POST",
            json: input,
          }),
        ),

      updateTask: (
        id: string,
        patch: Partial<TaskInput & { archived: boolean }>,
      ) =>
        run("Couldn't save the task", () =>
          apiFetch<PlannerTask>(`/api/planner/tasks/${id}`, {
            method: "PATCH",
            json: patch,
          }),
        ),

      deleteTask: (id: string) =>
        run("Couldn't delete the task", () =>
          apiFetch<null>(`/api/planner/tasks/${id}`, { method: "DELETE" }),
        ),

      setStatus: async (taskId: string, date: string, status: TaskStatus) => {
        const key = ["planner", "day", date];
        await queryClient.cancelQueries({ queryKey: key });
        const before = queryClient.getQueriesData<PlannerDay>({
          queryKey: key,
        });
        queryClient.setQueriesData<PlannerDay>(
          { queryKey: key },
          (day) =>
            day && {
              ...day,
              tasks: day.tasks.map((t) =>
                t.id === taskId ? { ...t, status } : t,
              ),
            },
        );
        try {
          await apiFetch(`/api/planner/tasks/${taskId}/checks/${date}`, {
            method: "PUT",
            json: { status },
          });
        } catch (error) {
          for (const [queryKey, data] of before) {
            queryClient.setQueryData(queryKey, data);
          }
          toast.error(`Couldn't update the task: ${toErrorMessage(error)}`);
        } finally {
          void refresh();
        }
      },

      /** Like ticking: shown at once, rolled back if the save fails. */
      setRating: async (date: string, patch: Partial<DayRating>) => {
        const key = ["planner", "day", date];
        await queryClient.cancelQueries({ queryKey: key });
        const before = queryClient.getQueriesData<PlannerDay>({
          queryKey: key,
        });
        queryClient.setQueriesData<PlannerDay>(
          { queryKey: key },
          (day) => day && { ...day, rating: { ...day.rating, ...patch } },
        );
        try {
          await apiFetch(`/api/planner/ratings/${date}`, {
            method: "PUT",
            json: patch,
          });
        } catch (error) {
          for (const [queryKey, data] of before) {
            queryClient.setQueryData(queryKey, data);
          }
          toast.error(`Couldn't save the rating: ${toErrorMessage(error)}`);
        } finally {
          void refresh();
        }
      },

      moveTasks: (taskIds: string[], to: string) =>
        run("Couldn't move the tasks", () =>
          apiFetch<{ moved: number }>("/api/planner/move", {
            method: "POST",
            json: { taskIds, to },
          }),
        ),

      createList: (name: string) =>
        run("Couldn't add the section", () =>
          apiFetch<PlannerList>("/api/planner/lists", {
            method: "POST",
            json: { name },
          }),
        ),

      renameList: (id: string, name: string) =>
        run("Couldn't rename the section", () =>
          apiFetch<PlannerList>(`/api/planner/lists/${id}`, {
            method: "PATCH",
            json: { name },
          }),
        ),

      deleteList: (id: string) =>
        run("Couldn't delete the section", () =>
          apiFetch<null>(`/api/planner/lists/${id}`, { method: "DELETE" }),
        ),

      reorderLists: (ids: string[]) =>
        run("Couldn't reorder the sections", () =>
          apiFetch<PlannerList[]>("/api/planner/lists", {
            method: "PUT",
            json: { ids },
          }),
        ),
    };
  }, [queryClient]);
}
