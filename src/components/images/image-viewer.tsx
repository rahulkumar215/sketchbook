"use client";

import { PenLine } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import type { ImageItem } from "./image-tile";
import { ImageLightbox, type LightboxImage } from "./image-lightbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes, timeAgo } from "@/lib/format";
import { imageSrc } from "@/lib/types";

type Props = {
  items: ImageItem[];
  index: number | null;
  onIndexChange: (index: number | null) => void;
};

function fileName(item: ImageItem): string {
  const ext = item.mimeType
    .split("/")[1]
    .replace("svg+xml", "svg")
    .replace("jpeg", "jpg");
  const base = item.title.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "");
  return `${base || "image"}-${item.fileId.slice(0, 8)}.${ext}`;
}

/** A drawing's image, full size, with its tags and a link to the drawing. */
export function ImageViewer({ items, index, onIndexChange }: Props) {
  const images = useMemo<LightboxImage[]>(
    () =>
      items.map((item) => ({
        src: imageSrc(item),
        alt: `Image in ${item.title}`,
        downloadName: fileName(item),
      })),
    [items],
  );
  const item = index === null ? undefined : items[index];

  return (
    <ImageLightbox
      images={images}
      index={index}
      onIndexChange={onIndexChange}
      title={item?.title ?? ""}
      description={
        item
          ? `${(index ?? 0) + 1} of ${items.length} · ${formatBytes(item.bytes)} · added ${timeAgo(item.createdAt)}`
          : undefined
      }
      actions={
        item ? (
          <Button asChild className="flex-1 sm:flex-none">
            <Link href={`/d/${item.drawingId}`}>
              <PenLine data-icon="inline-start" />
              Open drawing
            </Link>
          </Button>
        ) : null
      }
    >
      {item && item.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {item.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              #{tag}
            </Badge>
          ))}
        </div>
      ) : null}
    </ImageLightbox>
  );
}
