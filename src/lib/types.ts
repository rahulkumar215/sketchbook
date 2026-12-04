import type { RepeatRule } from "@/lib/planner/repeat";
import type {
  Horizon,
  ManifestationStatus,
} from "@/lib/manifestations/horizon";
/** Shapes shared by the API routes and the browser. */

export type LibraryFolder = {
  id: string;
  name: string;
  parentId: string | null;
};

export type LibraryDrawing = {
  id: string;
  title: string;
  folderId: string | null;
  tags: string[];
  updatedAt: string;
};

export type LibraryData = {
  folders: LibraryFolder[];
  drawings: LibraryDrawing[];
  storageBytes: number;
};

export type DrawingScene = {
  id: string;
  title: string;
  elements: unknown[];
  appState: Record<string, unknown>;
  /** Ids of stored images; each is fetched separately. */
  fileIds: string[];
};

export type StoredFile = {
  id: string;
  mimeType: string;
  dataURL: string;
  created: number;
};

export type UsageData = {
  totalBytes: number;
  /** On-disk size (incl. indexes) per kind of content. */
  breakdown: {
    images: number;
    drawings: number;
    journal: number;
    other: number;
  };
  counts: { drawings: number; folders: number; images: number; tags: number };
  largest: {
    id: string;
    title: string;
    sceneBytes: number;
    imageBytes: number;
  }[];
  /** Cumulative content size by creation day, gaps filled, oldest first. */
  growth: { date: string; bytes: number }[];
};

/** Neon's free plan allows 1 GB of storage per project (since 2026). */
export const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;

/** One stored image, without its data (that is fetched per tile). */
export type GalleryImage = {
  drawingId: string;
  fileId: string;
  mimeType: string;
  /** Decoded size, approximated from the base64 length. */
  bytes: number;
  createdAt: string;
};

/** A shape library added with "Browse libraries" (only its URL is stored). */
export type AddedShapeLibrary = {
  id: string;
  url: string;
  name: string;
  createdAt: string;
};

/** URL that serves an image's raw bytes, for <img src>. */
export function imageSrc(image: Pick<GalleryImage, "drawingId" | "fileId">) {
  return `/api/images/${image.drawingId}/${encodeURIComponent(image.fileId)}`;
}

/** A journal page. Missing pages come back empty with updatedAt null. */
export type JournalDoc = {
  key: string;
  content: unknown[];
  updatedAt: string | null;
};

/** One journal page as a card: see src/lib/journal/summary.ts. */
export type JournalCard = {
  key: string;
  kind: "day" | "week";
  preview: string[];
  words: number;
  images: number;
  tasks: { done: number; total: number } | null;
  updatedAt: string;
};

/** A planner section, such as "Top priorities". */
export type PlannerList = { id: string; name: string; position: number };

export type PlannerTask = {
  id: string;
  listId: string;
  title: string;
  notes: string;
  /** "HH:MM", or null for an untimed task. */
  time: string | null;
  /** One-off tasks: the day it is planned for. */
  date: string | null;
  /** Repeating tasks: the rule (see src/lib/planner/repeat.ts). */
  repeat: RepeatRule | null;
  archived: boolean;
};

export type TaskStatus = "done" | "skipped" | null;

/** Everything the planner shows for one day. */
export type PlannerDay = {
  date: string;
  lists: PlannerList[];
  /** `minutes`: time logged against the task on this day. */
  tasks: (PlannerTask & { status: TaskStatus; minutes: number })[];
  /** Unfinished one-off tasks from earlier days (only when asked for). */
  overdue: PlannerTask[];
  rating: DayRating;
};

export const RATING_KEYS = ["productivity", "mood", "health"] as const;
export type RatingKey = (typeof RATING_KEYS)[number];
/** "Rate your day": 1-5 each, null when not rated. */
export type DayRating = Record<RatingKey, number | null>;

/** What a day card shows besides the journal: tasks done and ratings. */
export type DaySignal = {
  date: string;
  /** Planner tasks that day, skipped ones left out. */
  tasks: { done: number; total: number } | null;
  rating: DayRating | null;
  /** Time logged; score is null when only breaks were logged. */
  time: { minutes: number; score: number | null } | null;
};

/** A block of time on the day page's time tracker. */
export type TimeEntry = {
  id: string;
  date: string;
  /** "HH:MM"; end may be "24:00". */
  start: string;
  end: string;
  activity: string;
  urgent: boolean;
  important: boolean;
  /** false for breaks and sleep: left out of the score. */
  counted: boolean;
  taskId: string | null;
  /** The linked task's title, if it still exists. */
  taskTitle: string | null;
};

export const REFLECTION_KINDS = [
  "gratitude",
  "good",
  "bad",
  "mistake",
  "other",
] as const;
export type ReflectionKind = (typeof REFLECTION_KINDS)[number];

/** A kind of reflection, such as "Grateful for". */
export type ReflectionTag = {
  id: string;
  name: string;
  emoji: string;
  kind: ReflectionKind;
  position: number;
  /** How many reflections use it. */
  count: number;
};

export type Reflection = {
  id: string;
  date: string;
  tagId: string;
  title: string;
  note: string;
  why: string;
  learned: string;
  nextTime: string;
  /** Days a mistake happened again, oldest first. */
  repeats: string[];
  images: { id: string; url: string }[];
  createdAt: string;
};

export type Manifestation = {
  id: string;
  title: string;
  affirmation: string;
  notes: string;
  /** What was picked: "year", "5-years", "custom"... */
  horizon: Horizon;
  /** The day that timeframe ended when picked; null for "someday". */
  targetDate: string | null;
  status: ManifestationStatus;
  achievedAt: string | null;
  achievedNote: string;
  /** Cover first. */
  images: { id: string; url: string }[];
  createdAt: string;
};

export type ExpenseCategory = {
  id: string;
  name: string;
  emoji: string;
  position: number;
  count: number;
};

export type Expense = {
  id: string;
  date: string;
  /** Paise: ₹1 = 100. */
  amount: number;
  categoryId: string;
  note: string;
};

export type TrackerDirection = "at_least" | "at_most";

export type Tracker = {
  id: string;
  name: string;
  emoji: string;
  unit: string;
  goal: number | null;
  direction: TrackerDirection;
  position: number;
  archived: boolean;
};

export type TrackerEntry = { trackerId: string; date: string; value: number };

export const SEARCH_KINDS = [
  "journal",
  "task",
  "reflection",
  "time",
  "expense",
] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

/** One search result; `href` is where selecting it goes. */
export type SearchHit = {
  kind: SearchKind;
  id: string;
  title: string;
  snippet: string;
  href: string;
  /** The day, week or month it belongs to, for display. */
  when: string | null;
};

export type JournalTemplate = {
  id: string;
  name: string;
  kind: "day" | "week" | "month" | null;
  /** BlockNote blocks, without ids or images. */
  content: unknown[];
};

/** A journal page that links a board. */
export type BoardMention = { key: string; title: string };
