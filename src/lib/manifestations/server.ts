import type { Prisma } from "@/generated/prisma/client";
import { toIso } from "@/lib/journal/period";
import type { Manifestation } from "@/lib/types";
import type { Horizon, ManifestationStatus } from "./horizon";

export const MAX_MANIFESTATION_IMAGES = 8;

export const manifestationSelect = {
  id: true,
  title: true,
  affirmation: true,
  notes: true,
  horizon: true,
  targetDate: true,
  status: true,
  achievedAt: true,
  achievedNote: true,
  createdAt: true,
  images: {
    select: { id: true },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  },
} satisfies Prisma.ManifestationSelect;

type ManifestationRow = Prisma.ManifestationGetPayload<{
  select: typeof manifestationSelect;
}>;

export const manifestationImageUrl = (id: string) =>
  `/api/manifestation-images/${id}`;

export function toManifestation(row: ManifestationRow): Manifestation {
  return {
    ...row,
    horizon: row.horizon as Horizon,
    status: row.status as ManifestationStatus,
    targetDate: row.targetDate ? toIso(row.targetDate) : null,
    achievedAt: row.achievedAt ? toIso(row.achievedAt) : null,
    images: row.images.map(({ id }) => ({
      id,
      url: manifestationImageUrl(id),
    })),
    createdAt: row.createdAt.toISOString(),
  };
}
