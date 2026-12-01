-- AlterTable
ALTER TABLE "journal_files" ADD COLUMN     "orphaned_at" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "journal_files_orphaned_at_idx" ON "journal_files"("orphaned_at");
