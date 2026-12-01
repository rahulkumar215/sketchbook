"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useToday } from "@/components/journal/use-today";
import { Button } from "@/components/ui/button";
import { shortLabel, type Period } from "@/lib/journal/period";
import { reflectionsQuery, reflectionTagsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import {
  ReflectionDialog,
  tagLabel,
  type ReflectionDialogState,
} from "./reflection-dialog";

const GOAL = 3;

/**
 * A week page's good things and gratitude, with a gentle aim of three.
 * No streaks or scores: just a nudge to notice what went well.
 */
export function WeekGoodThings({ period }: { period: Period }) {
  const today = useToday();
  const tags = useQuery(reflectionTagsQuery);
  const list = useQuery(
    reflectionsQuery({ from: period.start, to: period.end }),
  );
  const [dialog, setDialog] = useState<ReflectionDialogState | null>(null);
  if (!tags.data || !list.data) return null;

  const positive = new Map(
    tags.data
      .filter((t) => t.kind === "good" || t.kind === "gratitude")
      .map((t) => [t.id, t]),
  );
  const good = list.data.filter((r) => positive.has(r.tagId));
  const firstGoodTag = [...positive.values()].find((t) => t.kind === "good");
  const addDate =
    today && today >= period.start && today <= period.end ? today : period.end;
  const isPast = today !== null && period.end < today;

  return (
    <section
      aria-label="Good things this week"
      className="flex flex-col gap-2 border p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Good things this week</h2>
        <span
          className="flex items-center gap-1"
          aria-label={`${Math.min(good.length, GOAL)} of ${GOAL}`}
        >
          {Array.from({ length: GOAL }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className={cn(
                "size-2.5 rounded-full border border-primary",
                i < good.length && "bg-primary",
              )}
            />
          ))}
        </span>
      </div>
      {good.length ? (
        <ul className="flex flex-col gap-1 text-sm">
          {good.map((r) => {
            const tag = positive.get(r.tagId);
            return (
              <li key={r.id} className="flex items-baseline gap-2">
                <span aria-hidden>{tag?.emoji || "•"}</span>
                <span className="min-w-0 flex-1">{r.title}</span>
                <Link
                  href={`/journal/${r.date}`}
                  className="shrink-0 text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                >
                  {shortLabel(r.date)}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      {good.length < GOAL ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {isPast
              ? "Anything good from this week you'd like to remember?"
              : `Try to notice ${GOAL} good things this week, small ones count.`}
          </span>
          {positive.size ? (
            <Button
              variant="outline"
              size="xs"
              onClick={() =>
                setDialog({ date: addDate, tagId: firstGoodTag?.id })
              }
            >
              <Plus />{" "}
              {firstGoodTag ? tagLabel(firstGoodTag) : "Add a good thing"}
            </Button>
          ) : null}
        </div>
      ) : null}
      {dialog ? (
        <ReflectionDialog
          state={dialog}
          tags={tags.data}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </section>
  );
}
