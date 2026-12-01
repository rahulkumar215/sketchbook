-- CreateTable
CREATE TABLE "day_ratings" (
    "date" DATE NOT NULL,
    "productivity" SMALLINT,
    "mood" SMALLINT,
    "health" SMALLINT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "day_ratings_pkey" PRIMARY KEY ("date")
);
