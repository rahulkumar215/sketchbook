-- CreateTable
CREATE TABLE "activity_days" (
    "date" DATE NOT NULL,
    "kinds" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_days_pkey" PRIMARY KEY ("date")
);

-- Fill in days the app was already used, from what is saved. Timestamps are
-- UTC, so a late-night edit may land on the next day; close enough for history.
INSERT INTO "activity_days" ("date", "kinds", "updated_at")
SELECT "d", bit_or("k"), CURRENT_TIMESTAMP FROM (
  SELECT "created_at"::date AS "d", 1 AS "k" FROM "journal_pages"
  UNION ALL SELECT "updated_at"::date, 1 FROM "journal_pages"
  UNION ALL SELECT "date", 2 FROM "task_checks"
  UNION ALL SELECT "created_at"::date, 2 FROM "tasks"
  UNION ALL SELECT "date", 4 FROM "day_ratings"
  UNION ALL SELECT "created_at"::date, 128 FROM "drawings"
  UNION ALL SELECT "updated_at"::date, 128 FROM "drawings"
) AS "s"
GROUP BY "d"
ON CONFLICT ("date") DO NOTHING;
