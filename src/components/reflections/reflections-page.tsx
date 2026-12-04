"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Settings2 } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useToday } from "@/components/journal/use-today";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toErrorMessage } from "@/lib/client-api";
import { reflectionsQuery, reflectionTagsQuery } from "@/lib/queries";
import type { Reflection } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ReflectionCard } from "./reflection-card";
import {
  ReflectionDialog,
  tagLabel,
  type ReflectionDialogState,
} from "./reflection-dialog";
import { TagManager } from "./tag-manager";

/** "all", a tag id, or the lessons view. */
type View = string;
const ALL = "all";
const LESSONS = "lessons";

const monthTitle = (key: string) =>
  new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${key}-01T00:00:00Z`));

function byMonth(items: Reflection[]): [string, Reflection[]][] {
  const groups = new Map<string, Reflection[]>();
  for (const r of items) {
    const key = r.date.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups];
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "shrink-0 border px-2.5 py-1 text-sm whitespace-nowrap transition-colors hover:bg-accent",
        active &&
          "border-primary bg-primary text-primary-foreground hover:bg-primary",
      )}
    >
      {children}
    </button>
  );
}

/** Every reflection, by tag or search, and the lessons from mistakes. */
export function ReflectionsPage() {
  const today = useToday();
  const [view, setView] = useState<View>(ALL);
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const tags = useQuery(reflectionTagsQuery);
  const list = useQuery(
    reflectionsQuery({
      q,
      tag: view !== ALL && view !== LESSONS ? view : undefined,
      lessons: view === LESSONS,
    }),
  );
  const [dialog, setDialog] = useState<ReflectionDialogState | null>(null);
  const [managing, setManaging] = useState(false);

  const tagById = new Map((tags.data ?? []).map((t) => [t.id, t]));
  const error = tags.error ?? list.error;
  const total = (tags.data ?? []).reduce((sum, t) => sum + t.count, 0);

  let body: React.ReactNode;
  if (error) {
    body = <p className="text-sm text-destructive">{toErrorMessage(error)}</p>;
  } else if (!list.data || !tags.data) {
    body = <Skeleton className="h-64" />;
  } else if (!list.data.length) {
    body = (
      <p className="text-sm text-muted-foreground">
        {q
          ? `Nothing matches “${q}”.`
          : view === LESSONS
            ? "No lessons yet. When you note a mistake, add what you learned and what you'll do next time; they collect here."
            : "Nothing here yet. Add reflections from any day's Reflect tab, or with New."}
      </p>
    );
  } else if (view === LESSONS) {
    // Mistakes that keep happening first: those lessons need rereading most.
    const sorted = [...list.data].sort(
      (a, b) =>
        b.repeats.length - a.repeats.length || b.date.localeCompare(a.date),
    );
    body = (
      <div className="grid gap-3 md:grid-cols-2">
        {sorted.map((r) => (
          <ReflectionCard
            key={r.id}
            reflection={r}
            tag={tagById.get(r.tagId)}
            showDate
            onEdit={(afterEdit) =>
              setDialog({ date: r.date, reflection: r, afterEdit })
            }
          />
        ))}
      </div>
    );
  } else {
    body = byMonth(list.data).map(([month, items]) => (
      <section key={month} className="flex flex-col gap-2">
        <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {monthTitle(month)} · {items.length}
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((r) => (
            <ReflectionCard
              key={r.id}
              reflection={r}
              tag={tagById.get(r.tagId)}
              showDate
              onEdit={(afterEdit) =>
                setDialog({ date: r.date, reflection: r, afterEdit })
              }
            />
          ))}
        </div>
      </section>
    ));
  }

  return (
    <>
      <PageHeader
        title="Reflections"
        description="Good things, gratitude, and lessons worth keeping"
        actions={
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Manage tags"
              title="Manage tags"
              onClick={() => setManaging(true)}
              disabled={!tags.data}
            >
              <Settings2 />
            </Button>
            <Button
              size="sm"
              onClick={() => today && setDialog({ date: today })}
              disabled={!today || !tags.data?.length}
            >
              <Plus /> New
            </Button>
          </div>
        }
      />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-3 py-4 md:px-6">
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reflections"
              aria-label="Search reflections"
              className="pl-8"
            />
          </div>
          <div
            className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 md:mx-0 md:flex-wrap md:px-0"
            aria-label="Show"
          >
            <Chip active={view === ALL} onClick={() => setView(ALL)}>
              All {tags.data ? total : ""}
            </Chip>
            {(tags.data ?? []).map((t) => (
              <Chip
                key={t.id}
                active={view === t.id}
                onClick={() => setView(t.id)}
              >
                {tagLabel(t)} {t.count}
              </Chip>
            ))}
            <Chip active={view === LESSONS} onClick={() => setView(LESSONS)}>
              📘 Lessons to review
            </Chip>
          </div>
        </div>
        {body}
      </main>
      {dialog && tags.data ? (
        <ReflectionDialog
          state={dialog}
          tags={tags.data}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {tags.data ? (
        <TagManager
          tags={tags.data}
          open={managing}
          onOpenChange={setManaging}
        />
      ) : null}
    </>
  );
}
