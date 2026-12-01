"use client";

import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { useToday } from "@/components/journal/use-today";
import { Button } from "@/components/ui/button";
import { shortLabel } from "@/lib/journal/period";
import type { Reflection, ReflectionTag } from "@/lib/types";
import { cn } from "@/lib/utils";
import { tagLabel } from "./reflection-dialog";
import { useReflectionActions } from "./use-reflections";

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));

function Detail({ label, text }: { label: string; text: string }) {
  if (!text) return null;
  return (
    <p className="text-xs">
      <span className="text-muted-foreground">{label}: </span>
      {text}
    </p>
  );
}

/** One reflection: tag, title, note, lesson, photos. Click to edit. */
export function ReflectionCard({
  reflection,
  tag,
  showDate,
  hideTag,
  onEdit,
  className,
}: {
  reflection: Reflection;
  tag?: ReflectionTag;
  /** On lists that span days, the date links to that day's page. */
  showDate?: boolean;
  /** Under a heading that already names the tag. */
  hideTag?: boolean;
  onEdit: () => void;
  className?: string;
}) {
  const today = useToday();
  const actions = useReflectionActions();
  const isMistake = tag?.kind === "mistake";
  const repeats = reflection.repeats;
  const againToday = today !== null && repeats.at(-1) === today;

  return (
    <article className={cn("flex flex-col gap-2 border p-3", className)}>
      {hideTag && !showDate ? null : (
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="truncate">
            {hideTag ? null : tag ? tagLabel(tag) : "Untagged"}
          </span>
          {showDate ? (
            <Link
              href={`/journal/${reflection.date}`}
              className="shrink-0 hover:text-foreground hover:underline"
            >
              {dateLabel(reflection.date)}
            </Link>
          ) : null}
        </div>
      )}
      <button
        type="button"
        onClick={onEdit}
        className="flex flex-col gap-1 text-left"
      >
        <h3 className="text-sm font-medium">{reflection.title}</h3>
        {reflection.note ? (
          <p className="line-clamp-4 text-xs whitespace-pre-line text-muted-foreground">
            {reflection.note}
          </p>
        ) : null}
        <Detail label="Why it happened" text={reflection.why} />
        <Detail label="Learned" text={reflection.learned} />
        <Detail label="Next time" text={reflection.nextTime} />
      </button>
      {reflection.images.length ? (
        <div className="grid grid-cols-4 gap-1.5">
          {reflection.images.map((img) => (
            <a
              key={img.id}
              href={img.url}
              target="_blank"
              rel="noreferrer"
              className="block aspect-square overflow-hidden border"
              aria-label="Open photo"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- served by our own API */}
              <img
                src={img.url}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
            </a>
          ))}
        </div>
      ) : null}
      {isMistake ? (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          {repeats.length ? (
            <span title={repeats.map(shortLabel).join(", ")}>
              Happened again {repeats.length}×, last{" "}
              {shortLabel(repeats.at(-1)!)}
            </span>
          ) : (
            <span>Hasn&apos;t happened again</span>
          )}
          {today ? (
            againToday ? (
              <Button
                variant="ghost"
                size="xs"
                className="ml-auto"
                onClick={() => void actions.undoAgain(reflection)}
              >
                <RotateCcw /> Undo
              </Button>
            ) : (
              <Button
                variant="outline"
                size="xs"
                className="ml-auto"
                onClick={() => void actions.happenedAgain(reflection, today)}
              >
                It happened again
              </Button>
            )
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
