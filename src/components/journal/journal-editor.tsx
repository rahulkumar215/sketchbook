"use client";

import "@blocknote/shadcn/style.css";
import { filterSuggestionItems } from "@blocknote/core";
import {
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  useCreateBlockNote,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useState } from "react";
import { compressImage } from "@/components/editor/compress-image";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { apiFetch, toErrorMessage } from "@/lib/client-api";
import { parsePeriod } from "@/lib/journal/period";
import { pageText } from "@/lib/journal/summary";
import { journalQuery } from "@/lib/queries";
import type { JournalTemplate } from "@/lib/types";
import { cn } from "@/lib/utils";
import { IMAGE_MIME_TYPES } from "@/lib/validators";
import {
  boardSlashItem,
  journalSchema,
  type JournalPartialBlock,
} from "./board-block";
import { TemplatesMenu, TemplateStarter } from "./templates";
import { useJournalAutosave, type SaveStatus } from "./use-journal-autosave";

const IMAGE_TYPES = new Set<string>(IMAGE_MIME_TYPES);

/** Nothing written yet: no blocks, or a single empty paragraph. */
function isEmptyDocument(blocks: unknown[]): boolean {
  return pageText(blocks) === "" && !blocks.some(hasNonText);
}

/** Images, tables and the like count as content even without text. */
function hasNonText(block: unknown): boolean {
  if (typeof block !== "object" || block === null) return false;
  const { type, children } = block as { type?: string; children?: unknown };
  if (type && type !== "paragraph" && type !== "heading") return true;
  return Array.isArray(children) && children.some(hasNonText);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });
}

/** Pasted or uploaded images: compressed like board images, stored per page. */
async function uploadImage(key: string, file: File): Promise<string> {
  if (!IMAGE_TYPES.has(file.type)) {
    throw new Error("Only images can be added to the journal for now");
  }
  const encoded = await compressImage(await readAsDataUrl(file), file.type);
  const { url } = await apiFetch<{ url: string }>(`/api/journal/${key}/files`, {
    method: "POST",
    json: encoded,
  });
  return url;
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: "Saved",
  pending: "Unsaved changes",
  saving: "Saving…",
  error: "Not saved",
};

function SaveIndicator({
  status,
  error,
  onRetry,
}: {
  status: SaveStatus;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <div
      role="status"
      className="flex h-6 items-center justify-end gap-2 text-xs text-muted-foreground"
    >
      {status === "error" ? (
        <>
          <span className="text-destructive">{error ?? STATUS_TEXT.error}</span>
          <Button size="xs" variant="outline" onClick={onRetry}>
            Retry
          </Button>
        </>
      ) : (
        <span>{STATUS_TEXT[status]}</span>
      )}
    </div>
  );
}

function Document({
  periodKey,
  initial,
  compact,
}: {
  periodKey: string;
  initial: unknown[];
  compact: boolean;
}) {
  const { resolvedTheme } = useTheme();
  const { status, error, onChange, flush } = useJournalAutosave(periodKey);
  const kind = parsePeriod(periodKey)?.kind ?? "day";
  const editor = useCreateBlockNote({
    schema: journalSchema,
    // BlockNote needs at least one block; undefined gives an empty paragraph.
    initialContent: initial.length
      ? (initial as JournalPartialBlock[])
      : undefined,
    uploadFile: (file) => uploadImage(periodKey, file),
  });
  const [empty, setEmpty] = useState(() => isEmptyDocument(editor.document));

  /** An empty page becomes the template; otherwise it's added at the end. */
  function applyTemplate(template: JournalTemplate) {
    const blocks = template.content as JournalPartialBlock[];
    if (!blocks.length) return;
    const doc = editor.document;
    if (isEmptyDocument(doc)) editor.replaceBlocks(doc, blocks);
    else editor.insertBlocks(blocks, doc[doc.length - 1], "after");
    editor.focus();
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <TemplatesMenu
          kind={kind}
          getContent={() => editor.document}
          onUse={applyTemplate}
        />
        <SaveIndicator
          status={status}
          error={error}
          onRetry={() => void flush()}
        />
      </div>
      {empty ? <TemplateStarter kind={kind} onUse={applyTemplate} /> : null}
      <BlockNoteView
        editor={editor}
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        onChange={() => {
          setEmpty(isEmptyDocument(editor.document));
          onChange(editor.document);
        }}
        className={cn(
          // Phones get narrower side gutters; BlockNote's 54px eats a third of the screen.
          "[&_.bn-editor]:bg-transparent [&_.bn-editor]:px-7 sm:[&_.bn-editor]:px-[54px]",
          compact ? "min-h-40" : "min-h-[60vh]",
        )}
        slashMenu={false}
      >
        <SuggestionMenuController
          triggerCharacter="/"
          getItems={async (query) =>
            filterSuggestionItems(
              [
                ...getDefaultReactSlashMenuItems(editor),
                boardSlashItem(editor),
              ],
              query,
            )
          }
        />
      </BlockNoteView>
    </div>
  );
}

/** Loads one journal page and edits it. Mounted per period (keyed by it). */
export default function JournalEditor({
  periodKey,
  compact = false,
}: {
  periodKey: string;
  /** Week and month pages: a shorter empty editor, so the cards stay in view. */
  compact?: boolean;
}) {
  const { data, error, isPending, refetch } = useQuery(journalQuery(periodKey));

  if (isPending) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Spinner className="size-5" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-sm">
        <p className="text-destructive">{toErrorMessage(error)}</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <Document periodKey={periodKey} initial={data.content} compact={compact} />
  );
}
