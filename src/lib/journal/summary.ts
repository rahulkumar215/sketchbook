/**
 * Turns a saved BlockNote document into what a card shows: the first few
 * lines, checklist progress, image count and word count. Works on plain JSON,
 * so the server can summarise pages without loading the editor.
 */

export type PageSummary = {
  /** First non-empty lines, checklist items prefixed with ☐ or ☑. */
  preview: string[];
  words: number;
  images: number;
  /** Checklist items anywhere on the page, or null when there are none. */
  tasks: { done: number; total: number } | null;
};

const PREVIEW_LINES = 6;
const PREVIEW_CHARS = 160;

type Block = {
  type?: unknown;
  props?: { checked?: unknown };
  content?: unknown;
  children?: unknown;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** Text inside a block's content: inline text, links, table cells. */
function textOf(node: unknown): string {
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (!isObject(node)) return "";
  if (node.type === "text" && typeof node.text === "string") return node.text;
  // Table rows and cells are separate words; inline text runs are not.
  for (const key of ["rows", "cells"]) {
    const parts = node[key];
    if (Array.isArray(parts))
      return parts.map(textOf).filter(Boolean).join(" ");
  }
  return textOf(node.content);
}

/** Blocks in reading order: each block, then its nested children. */
function* walk(blocks: unknown): Generator<Block> {
  if (!Array.isArray(blocks)) return;
  for (const block of blocks) {
    if (!isObject(block)) continue;
    yield block as Block;
    yield* walk(block.children);
  }
}

function lineFor(block: Block, text: string): string {
  if (block.type === "checkListItem") {
    return `${block.props?.checked === true ? "☑" : "☐"} ${text}`;
  }
  if (block.type === "bulletListItem") return `• ${text}`;
  return text;
}

export function summarize(content: unknown): PageSummary {
  const preview: string[] = [];
  let words = 0;
  let images = 0;
  let done = 0;
  let total = 0;

  for (const block of walk(content)) {
    if (block.type === "image") images += 1;
    if (block.type === "checkListItem") {
      total += 1;
      if (block.props?.checked === true) done += 1;
    }
    const text = textOf(block.content).replace(/\s+/g, " ").trim();
    if (!text) continue;
    words += text.split(" ").length;
    if (preview.length < PREVIEW_LINES) {
      const line = lineFor(block, text);
      preview.push(
        line.length > PREVIEW_CHARS
          ? `${line.slice(0, PREVIEW_CHARS - 1)}…`
          : line,
      );
    }
  }

  return { preview, words, images, tasks: total ? { done, total } : null };
}

/** Nothing worth showing: no text and no images. */
export function isEmptySummary(summary: PageSummary): boolean {
  return summary.words === 0 && summary.images === 0;
}

/** A page's plain text, one block per line, for search. */
export function pageText(content: unknown): string {
  const lines: string[] = [];
  for (const block of walk(content)) {
    const text = textOf(block.content).replace(/\s+/g, " ").trim();
    if (text) lines.push(text);
  }
  return lines.join("\n");
}
