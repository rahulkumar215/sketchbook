-- CreateEnum
CREATE TYPE "JournalKind" AS ENUM ('day', 'week', 'month');

-- CreateTable
CREATE TABLE "journal_pages" (
    "id" UUID NOT NULL,
    "kind" "JournalKind" NOT NULL,
    "period_start" DATE NOT NULL,
    "content" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "journal_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_files" (
    "id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data_url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "journal_pages_kind_period_start_key" ON "journal_pages"("kind", "period_start");

-- CreateIndex
CREATE INDEX "journal_files_page_id_idx" ON "journal_files"("page_id");

-- AddForeignKey
ALTER TABLE "journal_files" ADD CONSTRAINT "journal_files_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "journal_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
