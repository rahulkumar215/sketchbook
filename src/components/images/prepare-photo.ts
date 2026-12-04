"use client";

import { compressImage } from "@/components/editor/compress-image";
import { IMAGE_MIME_TYPES } from "@/lib/validators";

export const IMAGE_TYPES = new Set<string>(IMAGE_MIME_TYPES);

/** A photo chosen in a form but not uploaded yet. */
export type PendingImage = { key: string; dataURL: string; mimeType: string };

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Couldn't read the image"));
    reader.readAsDataURL(file);
  });
}

let pendingKey = 0;

/** Reads and shrinks a chosen photo, ready to upload on save. */
export async function preparePhoto(file: File): Promise<PendingImage> {
  if (!IMAGE_TYPES.has(file.type)) throw new Error("Only images can be added");
  const { dataURL, mimeType } = await compressImage(
    await readAsDataUrl(file),
    file.type,
  );
  return { key: `pending-${++pendingKey}`, dataURL, mimeType };
}
