"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toErrorMessage } from "@/lib/client-api";
import { reflectionsQuery, reflectionTagsQuery } from "@/lib/queries";
import { ReflectionCard } from "./reflection-card";
import {
  ReflectionDialog,
  tagLabel,
  type ReflectionDialogState,
} from "./reflection-dialog";

/** The day page's Reflect tab: that day's reflections, and quick adds. */
export function DayReflections({ date }: { date: string }) {
  const tags = useQuery(reflectionTagsQuery);
  const list = useQuery(reflectionsQuery({ date }));
  const [dialog, setDialog] = useState<ReflectionDialogState | null>(null);

  const error = tags.error ?? list.error;
  if (error) {
    return <p className="text-sm text-destructive">{toErrorMessage(error)}</p>;
  }
  if (!tags.data || !list.data) return <Skeleton className="h-48" />;
  const allTags = tags.data;
  const items = list.data;

  const tagById = new Map(allTags.map((t) => [t.id, t]));
  // Grouped by tag, in the tags' order.
  const groups = allTags
    .map((tag) => ({
      tag,
      items: items.filter((r) => r.tagId === tag.id),
    }))
    .filter((g) => g.items.length);

  return (
    <section aria-label="Reflections" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-xs text-muted-foreground">Add a</span>
        <div className="flex flex-wrap gap-1.5">
          {allTags.map((tag) => (
            <Button
              key={tag.id}
              variant="outline"
              size="sm"
              onClick={() => setDialog({ date, tagId: tag.id })}
            >
              {tagLabel(tag)}
            </Button>
          ))}
        </div>
      </div>

      {groups.length ? (
        groups.map(({ tag, items }) => (
          <div key={tag.id} className="flex flex-col gap-2">
            <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {tagLabel(tag)}
            </h3>
            {items.map((r) => (
              <ReflectionCard
                key={r.id}
                reflection={r}
                tag={tagById.get(r.tagId)}
                hideTag
                onEdit={(afterEdit) =>
                  setDialog({ date, reflection: r, afterEdit })
                }
              />
            ))}
          </div>
        ))
      ) : (
        <p className="text-sm text-muted-foreground">
          Nothing yet. Something you&apos;re grateful for, a good moment, or a
          mistake worth remembering: write it down while it&apos;s fresh.
        </p>
      )}

      <div className="flex items-center justify-between gap-2 text-xs">
        <Link
          href="/reflections"
          className="text-muted-foreground hover:text-foreground hover:underline"
        >
          All reflections and lessons →
        </Link>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => setDialog({ date })}
          className="text-muted-foreground"
        >
          <Plus /> New
        </Button>
      </div>

      {dialog ? (
        <ReflectionDialog
          state={dialog}
          tags={allTags}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </section>
  );
}
