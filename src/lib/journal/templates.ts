/**
 * A page's blocks made reusable: image blocks are dropped (their files
 * belong to the original page and are cleaned up with it) and block ids are
 * removed so each use gets fresh ones.
 */
export function cleanTemplate(blocks: unknown[]): unknown[] {
  return blocks.flatMap((block) => {
    if (typeof block !== "object" || block === null) return [];
    const rest: Record<string, unknown> = { ...block };
    const { children } = rest;
    delete rest.id;
    delete rest.children;
    if (rest.type === "image") return [];
    return [
      {
        ...rest,
        ...(Array.isArray(children)
          ? { children: cleanTemplate(children) }
          : {}),
      },
    ];
  });
}

export const templateSelect = {
  id: true,
  name: true,
  kind: true,
  content: true,
} as const;
