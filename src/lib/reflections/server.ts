import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { toIso } from "@/lib/journal/period";
import type { Reflection, ReflectionTag } from "@/lib/types";

export const MAX_REFLECTION_IMAGES = 4;

export const reflectionSelect = {
  id: true,
  date: true,
  tagId: true,
  title: true,
  note: true,
  why: true,
  learned: true,
  nextTime: true,
  repeats: true,
  createdAt: true,
  images: { select: { id: true }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.ReflectionSelect;

type ReflectionRow = Prisma.ReflectionGetPayload<{
  select: typeof reflectionSelect;
}>;

export const reflectionImageUrl = (id: string) =>
  `/api/reflection-images/${id}`;

export function toReflection(row: ReflectionRow): Reflection {
  return {
    ...row,
    date: toIso(row.date),
    repeats: row.repeats.map(toIso).sort(),
    images: row.images.map(({ id }) => ({ id, url: reflectionImageUrl(id) })),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listTags(): Promise<ReflectionTag[]> {
  const rows = await db().reflectionTag.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      emoji: true,
      kind: true,
      position: true,
      _count: { select: { reflections: true } },
    },
  });
  return rows.map(({ _count, ...tag }) => ({
    ...tag,
    count: _count.reflections,
  }));
}
