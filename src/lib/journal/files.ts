import type { Prisma } from "@/generated/prisma/client";

/**
 * Cleanup for images pasted into journal pages.
 *
 * Drawings can delete a removed image at once because Excalidraw keeps the
 * image data and re-uploads it on undo. BlockNote keeps only the URL, so an
 * immediate delete would break undo, cut-and-paste between pages, and copies
 * on other pages. Instead an unused image is marked, and deleted only once it
 * has gone GRACE_DAYS without any page using it. Any page mentioning the id
 * keeps it: the worst case is an unused image living longer, never a broken one.
 */
export const GRACE_DAYS = 7;

const FILE_URL =
  /\/api\/journal-files\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi;

/** Every journal image a document points at, wherever it sits in the blocks. */
export function referencedFileIds(content: unknown): string[] {
  const ids = new Set<string>();
  for (const match of JSON.stringify(content).matchAll(FILE_URL)) {
    ids.add(match[1].toLowerCase());
  }
  return [...ids];
}

/**
 * Runs after a page is saved, inside the same transaction, so a failed save
 * never deletes anything. Returns how many images were marked and deleted.
 */
export async function cleanUpJournalFiles(
  tx: Prisma.TransactionClient,
  pageId: string,
  content: unknown,
): Promise<{ restored: number; marked: number; deleted: number }> {
  const ids = referencedFileIds(content);

  // 1. Images this page uses are not unused, even ones owned by another page
  //    (undo brought one back, or it was pasted in).
  const restored = await tx.$executeRaw`
    UPDATE journal_files SET orphaned_at = NULL
    WHERE orphaned_at IS NOT NULL AND id = ANY(${ids}::uuid[])`;

  // 2. This page's images that no page mentions any more start their grace
  //    period. The just-saved content is already visible in this transaction.
  const marked = await tx.$executeRaw`
    UPDATE journal_files f SET orphaned_at = now()
    WHERE f.page_id = ${pageId}::uuid
      AND f.orphaned_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM journal_pages p
        WHERE strpos(p.content::text, f.id::text) > 0
      )`;

  // 3. Delete images unused for the whole grace period, and uploads that never
  //    made it into a saved page. Checked against every page one last time.
  const deleted = await tx.$executeRaw`
    DELETE FROM journal_files f
    WHERE (
        f.orphaned_at < now() - make_interval(days => ${GRACE_DAYS})
        OR (
          f.orphaned_at IS NULL
          AND f.created_at < (now() AT TIME ZONE 'UTC') - make_interval(days => ${GRACE_DAYS})
        )
      )
      AND NOT EXISTS (
        SELECT 1 FROM journal_pages p
        WHERE strpos(p.content::text, f.id::text) > 0
      )`;

  return { restored, marked, deleted };
}
