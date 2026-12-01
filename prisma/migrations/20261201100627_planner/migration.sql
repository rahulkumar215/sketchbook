-- CreateEnum
CREATE TYPE "RepeatKind" AS ENUM ('daily', 'weekly', 'interval', 'monthly');

-- CreateEnum
CREATE TYPE "TaskCheckStatus" AS ENUM ('done', 'skipped');

-- CreateTable
CREATE TABLE "task_lists" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_lists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tasks" (
    "id" UUID NOT NULL,
    "list_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "time" TEXT,
    "date" DATE,
    "repeat_kind" "RepeatKind",
    "repeat_days" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "repeat_every" INTEGER,
    "repeat_start" DATE,
    "repeat_end" DATE,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_checks" (
    "task_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "status" "TaskCheckStatus" NOT NULL,

    CONSTRAINT "task_checks_pkey" PRIMARY KEY ("task_id","date")
);

-- CreateIndex
CREATE INDEX "tasks_date_idx" ON "tasks"("date");

-- CreateIndex
CREATE INDEX "tasks_repeat_kind_archived_idx" ON "tasks"("repeat_kind", "archived");

-- CreateIndex
CREATE INDEX "tasks_list_id_idx" ON "tasks"("list_id");

-- CreateIndex
CREATE INDEX "task_checks_date_idx" ON "task_checks"("date");

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "task_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_checks" ADD CONSTRAINT "task_checks_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
