"use client";

import {
  BlockNoteSchema,
  defaultBlockSpecs,
  insertOrUpdateBlockForSlashMenu,
} from "@blocknote/core";
import { createReactBlockSpec } from "@blocknote/react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, PenLine, Shapes } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { libraryQuery } from "@/lib/queries";

const PICKER_LIMIT = 8;

function relativeDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function shortDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function BoardPicker({
  onPick,
  onCancel,
}: {
  onPick: (id: string) => void;
  onCancel?: () => void;
}) {
  const { data, isPending } = useQuery(libraryQuery);
  const [filter, setFilter] = useState("");
  const needle = filter.trim().toLowerCase();
  const drawings = [...(data?.drawings ?? [])]
    .filter((d) => !needle || d.title.toLowerCase().includes(needle))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, PICKER_LIMIT);

  return (
    <div
      contentEditable={false}
      className="flex w-full flex-col gap-2 rounded-md border bg-muted/30 p-3"
    >
      <div className="flex items-center gap-2">
        <Shapes className="size-4 shrink-0 text-muted-foreground" />
        <Input
          aria-label="Find a board"
          placeholder="Find a board to link…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-8"
          autoFocus
        />
        {onCancel ? (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
      {isPending ? (
        <p className="text-xs text-muted-foreground">Loading boards…</p>
      ) : drawings.length ? (
        <ul className="flex flex-col">
          {drawings.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => onPick(d.id)}
                className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
              >
                <span className="truncate">{d.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {relativeDay(d.updatedAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">
          {needle
            ? "No board has that name."
            : "You haven't drawn anything yet."}
        </p>
      )}
    </div>
  );
}

function BoardCard({
  drawingId,
  editable,
  onChange,
}: {
  drawingId: string;
  editable: boolean;
  onChange: () => void;
}) {
  const { data, isPending } = useQuery(libraryQuery);
  const drawing = data?.drawings.find((d) => d.id === drawingId);
  const missing = !isPending && !drawing;

  return (
    <div
      contentEditable={false}
      className="flex w-full items-center gap-2 rounded-md border bg-card p-2.5 sm:gap-3 sm:p-3"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Shapes className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">
          {isPending ? "Loading…" : (drawing?.title ?? "Board deleted")}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {drawing
            ? `Board · ${shortDay(drawing.updatedAt)}`
            : missing
              ? "This board no longer exists"
              : "Board"}
        </span>
      </span>
      {editable ? (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Link a different board"
          onClick={onChange}
          className="text-muted-foreground"
        >
          <PenLine />
        </Button>
      ) : null}
      {drawing ? (
        <Button variant="outline" size="sm" asChild>
          {/* BlockNote colours and underlines links inside the editor. */}
          <Link
            href={`/d/${drawingId}`}
            className="text-foreground! no-underline!"
          >
            <span className="hidden sm:inline">Open</span>
            <ArrowUpRight />
            <span className="sr-only sm:hidden">Open board</span>
          </Link>
        </Button>
      ) : null}
    </div>
  );
}

/** A journal block that links one of your boards. */
export const createBoardBlock = createReactBlockSpec(
  {
    type: "board",
    propSchema: { drawingId: { default: "" } },
    content: "none",
  },
  {
    render: function BoardBlock({ block, editor }) {
      const [changing, setChanging] = useState(false);
      const { drawingId } = block.props;
      const pick = (id: string) => {
        setChanging(false);
        editor.updateBlock(block, { props: { drawingId: id } });
      };
      if (!drawingId || changing) {
        return (
          <BoardPicker
            onPick={pick}
            onCancel={drawingId ? () => setChanging(false) : undefined}
          />
        );
      }
      return (
        <BoardCard
          drawingId={drawingId}
          editable={editor.isEditable}
          onChange={() => setChanging(true)}
        />
      );
    },
  },
);

/** The journal's blocks: BlockNote's defaults plus board cards. */
export const journalSchema = BlockNoteSchema.create({
  blockSpecs: { ...defaultBlockSpecs, board: createBoardBlock() },
});
export type JournalEditor = typeof journalSchema.BlockNoteEditor;
export type JournalPartialBlock = typeof journalSchema.PartialBlock;

/** The "/" menu entry that adds a board card. */
export function boardSlashItem(editor: JournalEditor) {
  return {
    title: "Board",
    subtext: "Link one of your drawings",
    aliases: ["drawing", "sketch", "excalidraw", "canvas"],
    group: "Other",
    icon: <Shapes size={18} />,
    onItemClick: () => {
      insertOrUpdateBlockForSlashMenu(editor, { type: "board" });
    },
  };
}
