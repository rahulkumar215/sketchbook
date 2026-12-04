import { z } from "zod";
import { isAllowedLibraryUrl } from "@/lib/shape-libraries";
import {
  HORIZON_KEYS,
  MANIFESTATION_STATUSES,
} from "@/lib/manifestations/horizon";

/** Vercel rejects request bodies over 4.5 MB; stay safely under it. */
export const MAX_FILE_DATA_URL_CHARS = 4_000_000;

export const IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "image/bmp",
  "image/avif",
] as const;

const title = z
  .string()
  .trim()
  .min(1, "Give it a title")
  .max(200, "Keep the title under 200 characters");
const folderName = z
  .string()
  .trim()
  .min(1, "Give the folder a name")
  .max(100, "Keep the name under 100 characters");
const jsonObject = z.record(z.string(), z.json());

const tagList = z
  .array(z.string().trim().min(1).max(40))
  .max(30)
  .transform((tags) => [...new Set(tags.map((t) => t.toLowerCase()))]);

export const loginSchema = z.object({
  password: z.string().min(1, "Enter your password").max(200),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const createFolderSchema = z.object({
  name: folderName,
  parentId: z.uuid().nullable(),
});

export const updateFolderSchema = z.object({
  name: folderName.optional(),
  parentId: z.uuid().nullable().optional(),
});

export const createDrawingSchema = z.object({
  title: title.optional(),
  folderId: z.uuid().nullable(),
});

export const updateDrawingSchema = z.object({
  title: title.optional(),
  folderId: z.uuid().nullable().optional(),
  tags: tagList.optional(),
  elements: z.array(jsonObject).optional(),
  appState: jsonObject.optional(),
  /** Image ids still used by the scene; any other stored image is pruned. */
  fileIds: z.array(z.string().min(1).max(100)).optional(),
});

export const uploadFileSchema = z.object({
  id: z.string().min(1).max(100),
  mimeType: z.enum(IMAGE_MIME_TYPES),
  dataURL: z
    .string()
    .max(MAX_FILE_DATA_URL_CHARS)
    .regex(/^data:image\/[a-z0-9+.-]+;base64,/),
});

/** A BlockNote document. Images are separate uploads, so this stays small. */
export const saveJournalSchema = z.object({
  content: z.array(jsonObject).max(10_000, "This page is too long to save"),
});

export const uploadJournalFileSchema = uploadFileSchema.omit({ id: true });

export const addShapeLibrarySchema = z.object({
  url: z
    .string()
    .max(500)
    .refine(
      isAllowedLibraryUrl,
      "Only libraries from libraries.excalidraw.com can be added",
    ),
});

/* ---- Form schemas (browser, react-hook-form) ---- */

export const folderFormSchema = z.object({ name: folderName });
export type FolderFormValues = z.infer<typeof folderFormSchema>;

export const drawingDetailsSchema = z.object({
  title,
  folderId: z.uuid().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(30, "Up to 30 tags"),
});
export type DrawingDetails = z.infer<typeof drawingDetailsSchema>;

export type UpdateDrawingInput = z.input<typeof updateDrawingSchema>;
export type UploadFileInput = z.infer<typeof uploadFileSchema>;
export type UploadJournalFileInput = z.infer<typeof uploadJournalFileSchema>;

/* ---------------- Planner ---------------- */

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-01")
  .refine(
    (s) => new Date(`${s}T00:00:00Z`).toISOString().startsWith(s),
    "That date doesn't exist",
  );

const repeatSchema = z
  .object({
    kind: z.enum(["daily", "weekly", "interval", "monthly"]),
    days: z.array(z.int().min(1).max(7)).max(7).default([]),
    every: z.int().min(1).max(365).nullable().default(null),
    start: isoDate,
    end: isoDate.nullable().default(null),
  })
  .refine((r) => r.kind !== "weekly" || r.days.length > 0, {
    message: "Pick at least one weekday",
  })
  .refine((r) => r.kind !== "interval" || r.every !== null, {
    message: "Say how many days between repeats",
  })
  .refine((r) => !r.end || r.end >= r.start, {
    message: "The end date is before the start date",
  })
  .transform((r) => ({
    ...r,
    days: r.kind === "weekly" ? [...new Set(r.days)].sort() : [],
    every: r.kind === "interval" ? r.every : null,
  }));

const taskFields = {
  listId: z.uuid(),
  title: z
    .string()
    .trim()
    .min(1, "Give the task a name")
    .max(300, "Keep the name under 300 characters"),
  notes: z.string().max(5000, "Keep notes under 5,000 characters"),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:30")
    .nullable(),
  date: isoDate.nullable(),
  repeat: repeatSchema.nullable(),
};

const oneOrOther = (t: { date?: string | null; repeat?: unknown }) =>
  !(t.date && t.repeat);

export const createTaskSchema = z
  .object({
    ...taskFields,
    notes: taskFields.notes.default(""),
    time: taskFields.time.default(null),
    date: taskFields.date.default(null),
    repeat: taskFields.repeat.default(null),
  })
  .refine((t) => oneOrOther(t) && (t.date || t.repeat), {
    message: "A task needs a day or a repeat rule",
  });

export const updateTaskSchema = z
  .object({ ...taskFields, archived: z.boolean() })
  .partial()
  .refine(oneOrOther, { message: "A task can't have a day and repeat" });
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const taskCheckSchema = z.object({
  status: z.enum(["done", "skipped"]).nullable(),
});

export const moveTasksSchema = z.object({
  taskIds: z.array(z.uuid()).min(1).max(500),
  to: isoDate,
});

const listName = z
  .string()
  .trim()
  .min(1, "Give the section a name")
  .max(60, "Keep the name under 60 characters");

export const createListSchema = z.object({ name: listName });
export const updateListSchema = z.object({ name: listName });
export const reorderListsSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(100),
});

const score = z.int().min(1).max(5).nullable();

/** Only the scores sent change; null clears one. */
export const rateDaySchema = z
  .object({ productivity: score, mood: score, health: score })
  .partial()
  .refine((r) => Object.keys(r).length > 0, { message: "Send a score" });

export const dateRangeSchema = z
  .object({ from: isoDate, to: isoDate })
  .refine((r) => r.from <= r.to, { message: "from is after to" });

const clock = z
  .string()
  .regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, "Use a time like 09:30");

const timeEntryFields = {
  date: isoDate,
  start: clock,
  end: clock,
  activity: z
    .string()
    .trim()
    .min(1, "Say what you were doing")
    .max(200, "Keep it under 200 characters"),
  urgent: z.boolean(),
  important: z.boolean(),
  counted: z.boolean(),
  taskId: z.uuid().nullable(),
};

const endsAfterStart = (e: { start?: string; end?: string }) =>
  !e.start || !e.end || e.end > e.start;
const endsAfterStartError = {
  message: "The end time must be after the start (split entries at midnight)",
};

export const createTimeEntrySchema = z
  .object({
    ...timeEntryFields,
    urgent: timeEntryFields.urgent.default(false),
    important: timeEntryFields.important.default(false),
    counted: timeEntryFields.counted.default(true),
    taskId: timeEntryFields.taskId.default(null),
  })
  .refine(endsAfterStart, endsAfterStartError);

/** Start and end are checked against each other on the server. */
export const updateTimeEntrySchema = z
  .object(timeEntryFields)
  .partial()
  .refine(endsAfterStart, endsAfterStartError);

const tagName = z
  .string()
  .trim()
  .min(1, "Give the tag a name")
  .max(40, "Keep the name under 40 characters");
const tagEmoji = z.string().trim().max(16, "Use a single emoji");
const reflectionKind = z.enum(["gratitude", "good", "bad", "mistake", "other"]);

export const createReflectionTagSchema = z.object({
  name: tagName,
  emoji: tagEmoji.default(""),
  kind: reflectionKind.default("other"),
});

export const updateReflectionTagSchema = z
  .object({ name: tagName, emoji: tagEmoji, kind: reflectionKind })
  .partial()
  .refine((t) => Object.keys(t).length > 0, { message: "Nothing to change" });

const reflectionText = z
  .string()
  .max(5000, "Keep each part under 5,000 characters");

const reflectionFields = {
  date: isoDate,
  tagId: z.uuid(),
  title: z
    .string()
    .trim()
    .min(1, "Give it a short title")
    .max(200, "Keep the title under 200 characters"),
  note: reflectionText,
  why: reflectionText,
  learned: reflectionText,
  nextTime: reflectionText,
  repeats: z.array(isoDate).max(366),
};

export const createReflectionSchema = z.object({
  ...reflectionFields,
  note: reflectionFields.note.default(""),
  why: reflectionFields.why.default(""),
  learned: reflectionFields.learned.default(""),
  nextTime: reflectionFields.nextTime.default(""),
  repeats: reflectionFields.repeats.default([]),
});

export const updateReflectionSchema = z
  .object(reflectionFields)
  .partial()
  .refine((r) => Object.keys(r).length > 0, { message: "Nothing to change" });

/** Filters for listing reflections; all optional. */
export const reflectionFilterSchema = z.object({
  date: isoDate.optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  tag: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
  /** Only mistakes with a lesson written down. */
  lessons: z.literal("1").optional(),
});

/* ---------------- Manifestations ---------------- */

const manifestationText = z
  .string()
  .max(10_000, "Keep it under 10,000 characters");

const manifestationFields = {
  title: z
    .string()
    .trim()
    .min(1, "Give it a short title")
    .max(200, "Keep the title under 200 characters"),
  affirmation: z
    .string()
    .trim()
    .max(300, "Keep the affirmation under 300 characters"),
  notes: manifestationText,
  horizon: z.enum(HORIZON_KEYS),
  /** Resolved on the device, so "today" and "this year" use its date. */
  targetDate: isoDate.nullable(),
  status: z.enum(MANIFESTATION_STATUSES),
  achievedAt: isoDate.nullable(),
  achievedNote: manifestationText,
  /** Image ids in the new order; the first becomes the cover. */
  imageOrder: z.array(z.uuid()).max(50),
};

/** Only "someday" goes without a date. */
const dateMatchesHorizon = (m: {
  horizon?: string;
  targetDate?: string | null;
}) =>
  m.horizon === undefined ||
  m.targetDate === undefined ||
  (m.horizon === "someday") === (m.targetDate === null);
const dateMatchesHorizonError = {
  message: "Pick a date, or choose Someday",
  path: ["targetDate"],
};

export const createManifestationSchema = z
  .object({
    title: manifestationFields.title,
    affirmation: manifestationFields.affirmation.default(""),
    notes: manifestationFields.notes.default(""),
    horizon: manifestationFields.horizon,
    targetDate: manifestationFields.targetDate,
  })
  .refine(dateMatchesHorizon, dateMatchesHorizonError);

export const updateManifestationSchema = z
  .object(manifestationFields)
  .partial()
  .refine((m) => Object.keys(m).length > 0, { message: "Nothing to change" })
  .refine((m) => (m.horizon === undefined) === (m.targetDate === undefined), {
    message: "Send the timeframe and its date together",
  })
  .refine(dateMatchesHorizon, dateMatchesHorizonError);

export const manifestationFilterSchema = z.object({
  status: z.enum(MANIFESTATION_STATUSES).optional(),
});

const shortName = (what: string) =>
  z
    .string()
    .trim()
    .min(1, `Give the ${what} a name`)
    .max(40, "Keep the name under 40 characters");
const emoji = z.string().trim().max(16, "Use a single emoji");

export const createCategorySchema = z.object({
  name: shortName("category"),
  emoji: emoji.default(""),
});
export const updateCategorySchema = z
  .object({ name: shortName("category"), emoji })
  .partial()
  .refine((c) => Object.keys(c).length > 0, { message: "Nothing to change" });

/** Paise, so ₹10,00,000 per entry at most. */
const paise = z
  .int("Use an amount like 120.50")
  .min(1, "Enter an amount above zero")
  .max(100_000_000, "That amount is too large");

const expenseFields = {
  date: isoDate,
  amount: paise,
  categoryId: z.uuid(),
  note: z.string().trim().max(200, "Keep the note under 200 characters"),
};
export const createExpenseSchema = z.object({
  ...expenseFields,
  note: expenseFields.note.default(""),
});
export const updateExpenseSchema = z
  .object(expenseFields)
  .partial()
  .refine((e) => Object.keys(e).length > 0, { message: "Nothing to change" });

export const budgetSchema = z.object({ monthly: paise.nullable() });

const trackerFields = {
  name: shortName("tracker"),
  emoji,
  unit: z.string().trim().max(20, "Keep the unit under 20 characters"),
  goal: z.number().min(0).max(1_000_000).nullable(),
  direction: z.enum(["at_least", "at_most"]),
  archived: z.boolean(),
};
export const createTrackerSchema = z.object({
  name: trackerFields.name,
  emoji: trackerFields.emoji.default(""),
  unit: trackerFields.unit.default(""),
  goal: trackerFields.goal.default(null),
  direction: trackerFields.direction.default("at_least"),
});
export const updateTrackerSchema = z
  .object(trackerFields)
  .partial()
  .refine((t) => Object.keys(t).length > 0, { message: "Nothing to change" });

/** null clears the day's value. */
export const trackerValueSchema = z.object({
  value: z.number().min(-1_000_000).max(1_000_000).nullable(),
});

const templateName = z
  .string()
  .trim()
  .min(1, "Give the template a name")
  .max(60, "Keep the name under 60 characters");
const templateKind = z.enum(["day", "week", "month"]).nullable();

export const createTemplateSchema = z.object({
  name: templateName,
  kind: templateKind.default(null),
  content: z
    .array(jsonObject)
    .max(2000, "This page is too long for a template"),
});

export const updateTemplateSchema = z
  .object({ name: templateName, kind: templateKind })
  .partial()
  .refine((t) => Object.keys(t).length > 0, { message: "Nothing to change" });
