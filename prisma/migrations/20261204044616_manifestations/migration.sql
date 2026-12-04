-- CreateTable
CREATE TABLE "manifestations" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "affirmation" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "horizon" TEXT NOT NULL,
    "target_date" DATE,
    "status" TEXT NOT NULL DEFAULT 'active',
    "achieved_at" DATE,
    "achieved_note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "manifestations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manifestation_images" (
    "id" UUID NOT NULL,
    "manifestation_id" UUID NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data_url" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "manifestation_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "manifestations_status_target_date_idx" ON "manifestations"("status", "target_date");

-- CreateIndex
CREATE INDEX "manifestation_images_manifestation_id_position_idx" ON "manifestation_images"("manifestation_id", "position");

-- AddForeignKey
ALTER TABLE "manifestation_images" ADD CONSTRAINT "manifestation_images_manifestation_id_fkey" FOREIGN KEY ("manifestation_id") REFERENCES "manifestations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
