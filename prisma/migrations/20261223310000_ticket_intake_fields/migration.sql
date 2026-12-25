-- CreateEnum
CREATE TYPE "TicketAffectedAudience" AS ENUM ('SYSTEM_ADMIN', 'STORE_STAFF', 'STORE_OWNER', 'OTHER');

-- CreateEnum
CREATE TYPE "TicketAffectedReach" AS ENUM ('ONE_PERSON_OR_STORE', 'SMALL_GROUP', 'LARGE_GROUP', 'WIDE_OR_SYSTEM');

-- CreateEnum
CREATE TYPE "TicketAffectedEmotion" AS ENUM ('CALM', 'MILD_UPSET', 'ANGRY', 'CRITICAL');

-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN "requestById" TEXT,
ADD COLUMN "recordById" TEXT,
ADD COLUMN "affectedAudience" "TicketAffectedAudience",
ADD COLUMN "affectedAudienceOther" TEXT NOT NULL DEFAULT '',
ADD COLUMN "affectedReach" "TicketAffectedReach",
ADD COLUMN "affectedEmotion" "TicketAffectedEmotion",
ADD COLUMN "screenshotUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN "wireframeUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN "videoUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN "issueNotes" TEXT NOT NULL DEFAULT '';

UPDATE "Ticket"
SET
  "requestById" = "openedById",
  "recordById" = "openedById",
  "affectedAudience" = 'SYSTEM_ADMIN',
  "affectedReach" = 'ONE_PERSON_OR_STORE',
  "affectedEmotion" = 'CALM';

ALTER TABLE "Ticket" ALTER COLUMN "requestById" SET NOT NULL;
ALTER TABLE "Ticket" ALTER COLUMN "recordById" SET NOT NULL;
ALTER TABLE "Ticket" ALTER COLUMN "affectedAudience" SET NOT NULL;
ALTER TABLE "Ticket" ALTER COLUMN "affectedReach" SET NOT NULL;
ALTER TABLE "Ticket" ALTER COLUMN "affectedEmotion" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_requestById_fkey" FOREIGN KEY ("requestById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_recordById_fkey" FOREIGN KEY ("recordById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "Ticket_requestById_idx" ON "Ticket"("requestById");