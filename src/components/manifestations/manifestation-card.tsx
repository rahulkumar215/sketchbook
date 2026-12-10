"use client";

import {
  CalendarClock,
  Ellipsis,
  Pencil,
  Trophy,
  Undo2,
  WandSparkles,
  Wind,
} from "lucide-react";
import { useState } from "react";
import { ImageLightbox } from "@/components/images/image-lightbox";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, timeLeft } from "@/lib/manifestations/horizon";
import type { Manifestation } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useManifestationActions } from "./use-manifestations";

function When({ m, today }: { m: Manifestation; today: string }) {
  if (m.status === "achieved" && m.achievedAt) {
    return <>Came true {formatDate(m.achievedAt)}</>;
  }
  if (m.status === "released") return <>Let go</>;
  if (!m.targetDate) return <>Someday</>;
  return (
    <span title={`By ${formatDate(m.targetDate)}`}>
      {timeLeft(m.targetDate, today)}
    </span>
  );
}

/**
 * One manifestation: cover image (opens every image full size), title,
 * affirmation and how long is left. Click the text to edit.
 */
export function ManifestationCard({
  m,
  today,
  onEdit,
  onAchieve,
}: {
  m: Manifestation;
  today: string;
  /** `afterEdit` runs when the editor closes by Save or Cancel. */
  onEdit: (afterEdit?: () => void) => void;
  onAchieve: () => void;
}) {
  const actions = useManifestationActions();
  // The open image by id, not position: editing can reorder or remove them.
  const [viewingId, setViewingId] = useState<string | null>(null);
  const found = m.images.findIndex((img) => img.id === viewingId);
  const viewing = found === -1 ? null : found;
  // Its image was removed: show the cover instead, or close if none are left.
  if (viewingId !== null && found === -1) {
    setViewingId(m.images[0]?.id ?? null);
  }
  const cover = m.images[0];
  const passed =
    m.status === "active" && m.targetDate !== null && m.targetDate < today;

  return (
    <article className="flex min-w-0 flex-col border">
      {cover ? (
        <button
          type="button"
          onClick={() => setViewingId(cover.id)}
          className="relative block aspect-[4/3] w-full overflow-hidden bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={`View images of ${m.title}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- served by our own API */}
          <img
            src={cover.url}
            alt=""
            loading="lazy"
            className={cn(
              "size-full object-cover transition-transform hover:scale-[1.02]",
              m.status !== "active" && "grayscale-[40%]",
            )}
          />
          {m.images.length > 1 ? (
            <span className="absolute right-1.5 bottom-1.5 bg-background/90 px-1.5 py-0.5 text-[11px] tabular-nums">
              +{m.images.length - 1}
            </span>
          ) : null}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onEdit()}
          className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 bg-muted/50 text-[11px] text-muted-foreground hover:bg-muted"
        >
          <WandSparkles className="size-5" aria-hidden />
          Add an image
        </button>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-2.5">
        <div className="flex items-start gap-1">
          <button
            type="button"
            onClick={() => onEdit()}
            className="flex min-w-0 flex-1 flex-col gap-1 text-left"
          >
            <h3 className="line-clamp-2 text-sm font-medium">{m.title}</h3>
            {m.affirmation ? (
              <p className="line-clamp-2 text-xs text-muted-foreground italic">
                {m.affirmation}
              </p>
            ) : null}
          </button>
          {/* non-modal: its items open Dialogs (see drawing-card.tsx) */}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Actions for ${m.title}`}
                className="-mt-0.5 -mr-1 shrink-0"
              >
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onEdit()}>
                <Pencil /> Edit
              </DropdownMenuItem>
              {m.status === "active" ? (
                <>
                  <DropdownMenuItem onSelect={onAchieve}>
                    <Trophy /> It came true
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void actions.release(m)}>
                    <Wind /> Let go
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem onSelect={() => void actions.reopen(m)}>
                  <Undo2 /> Back on the board
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <span
          className={cn(
            "mt-auto flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums",
            passed && "text-amber-600 dark:text-amber-400",
          )}
        >
          <CalendarClock className="size-3 shrink-0" aria-hidden />
          <When m={m} today={today} />
        </span>

        {m.status === "achieved" && m.achievedNote ? (
          <p className="line-clamp-3 text-xs">{m.achievedNote}</p>
        ) : null}

        {passed ? (
          <div className="flex flex-wrap gap-1 pt-1">
            <Button size="xs" onClick={onAchieve}>
              It came true
            </Button>
            <Button size="xs" variant="outline" onClick={() => onEdit()}>
              New date
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void actions.release(m)}
            >
              Let go
            </Button>
          </div>
        ) : null}
      </div>

      {m.images.length ? (
        <ImageLightbox
          images={m.images.map((img, i) => ({
            src: img.url,
            alt: `Image ${i + 1} for ${m.title}`,
          }))}
          index={viewing}
          onIndexChange={(i) =>
            setViewingId(i === null ? null : m.images[i].id)
          }
          actions={
            <Button
              className="flex-1 sm:flex-none"
              onClick={() => {
                const reopen = viewingId;
                setViewingId(null);
                onEdit(() => setViewingId(reopen));
              }}
            >
              <Pencil data-icon="inline-start" />
              Edit
            </Button>
          }
          title={m.title}
          description={
            viewing === null
              ? undefined
              : [
                  `${viewing + 1} of ${m.images.length}`,
                  m.targetDate ? `by ${formatDate(m.targetDate)}` : "someday",
                ].join(" · ")
          }
        >
          {m.affirmation ? (
            <p className="text-center text-sm italic">{m.affirmation}</p>
          ) : null}
        </ImageLightbox>
      ) : null}
    </article>
  );
}
