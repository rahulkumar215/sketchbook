-- CreateEnum
CREATE TYPE "ReflectionKind" AS ENUM ('gratitude', 'good', 'bad', 'mistake', 'other');

-- CreateTable
CREATE TABLE "reflection_tags" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "emoji" TEXT NOT NULL DEFAULT '',
    "kind" "ReflectionKind" NOT NULL DEFAULT 'other',
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reflection_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reflections" (
    "id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "tag_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "why" TEXT NOT NULL DEFAULT '',
    "learned" TEXT NOT NULL DEFAULT '',
    "next_time" TEXT NOT NULL DEFAULT '',
    "repeats" DATE[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reflections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reflection_images" (
    "id" UUID NOT NULL,
    "reflection_id" UUID NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data_url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reflection_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reflections_date_idx" ON "reflections"("date");

-- CreateIndex
CREATE INDEX "reflections_tag_id_idx" ON "reflections"("tag_id");

-- CreateIndex
CREATE INDEX "reflection_images_reflection_id_idx" ON "reflection_images"("reflection_id");

-- AddForeignKey
ALTER TABLE "reflections" ADD CONSTRAINT "reflections_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "reflection_tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reflection_images" ADD CONSTRAINT "reflection_images_reflection_id_fkey" FOREIGN KEY ("reflection_id") REFERENCES "reflections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The four starting tags; all can be renamed or removed.
INSERT INTO "reflection_tags" ("id", "name", "emoji", "kind", "position") VALUES
  (gen_random_uuid(), 'Grateful for', '🙏', 'gratitude', 0),
  (gen_random_uuid(), 'Good thing', '✨', 'good', 1),
  (gen_random_uuid(), 'Bad thing', '🌧️', 'bad', 2),
  (gen_random_uuid(), 'Mistake', '🧩', 'mistake', 3);
