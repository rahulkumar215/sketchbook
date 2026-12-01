-- CreateTable
CREATE TABLE "journal_templates" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "JournalKind",
    "content" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "journal_templates_pkey" PRIMARY KEY ("id")
);
