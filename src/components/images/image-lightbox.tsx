"use client";

import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import Image from "next/image";
import type { KeyboardEvent, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type LightboxImage = {
  src: string;
  alt: string;
  /** Name for the Download button. Omitted: the browser picks one. */
  downloadName?: string;
};

type Props = {
  images: LightboxImage[];
  /** The open image, or null when closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
  title: string;
  /** Under the title. Defaults to "2 of 5". */
  description?: ReactNode;
  /** Between the image and the buttons, such as tags. */
  children?: ReactNode;
  /** More buttons beside Download, such as "Open drawing" or "Edit". */
  actions?: ReactNode;
};

/**
 * Full-size view of one image in a list; arrow keys and the buttons step
 * through it. Used by the Images page, reflections and manifestations.
 */
export function ImageLightbox({
  images,
  index,
  onIndexChange,
  title,
  description,
  children,
  actions,
}: Props) {
  const image = index === null ? undefined : images[index];
  const current = index ?? 0;
  const many = images.length > 1;

  function step(delta: number) {
    const next = current + delta;
    if (next >= 0 && next < images.length) onIndexChange(next);
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  }

  return (
    <Dialog
      open={image !== undefined}
      onOpenChange={(open) => {
        if (!open) onIndexChange(null);
      }}
    >
      {image ? (
        <DialogContent className="sm:max-w-4xl" onKeyDown={handleKeyDown}>
          <DialogHeader>
            <DialogTitle className="truncate pr-6">{title}</DialogTitle>
            <DialogDescription className="tabular-nums">
              {description ?? `${current + 1} of ${images.length}`}
            </DialogDescription>
          </DialogHeader>
          <div className="relative h-[55vh] w-full bg-muted sm:h-[65vh]">
            <Image
              src={image.src}
              alt={image.alt}
              fill
              unoptimized
              sizes="(min-width: 640px) 896px, 92vw"
              className="object-contain"
            />
          </div>
          {children}
          <DialogFooter className="gap-2 sm:justify-between">
            {many ? (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous image"
                  disabled={current === 0}
                  onClick={() => step(-1)}
                >
                  <ChevronLeft />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next image"
                  disabled={current >= images.length - 1}
                  onClick={() => step(1)}
                >
                  <ChevronRight />
                </Button>
              </div>
            ) : (
              <span aria-hidden />
            )}
            <div className="flex gap-2">
              <Button variant="outline" asChild className="flex-1 sm:flex-none">
                <a href={image.src} download={image.downloadName ?? ""}>
                  <Download data-icon="inline-start" />
                  Download
                </a>
              </Button>
              {actions}
            </div>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
