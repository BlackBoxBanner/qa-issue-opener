-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'TASK_QA_FAILED';
ALTER TYPE "NotificationType" ADD VALUE 'TASK_QA_PASSED';

-- AlterTable
ALTER TABLE "TestCase" ADD COLUMN "taskId" TEXT;
ALTER TABLE "TestCase" ADD COLUMN "backlogItemId" TEXT;

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "taskId" TEXT;

-- CreateIndex
CREATE INDEX "TestCase_taskId_idx" ON "TestCase"("taskId");
CREATE INDEX "TestCase_backlogItemId_idx" ON "TestCase"("backlogItemId");
CREATE INDEX "Notification_taskId_idx" ON "Notification"("taskId");

-- AddForeignKey
ALTER TABLE "TestCase" ADD CONSTRAINT "TestCase_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TestCase" ADD CONSTRAINT "TestCase_backlogItemId_fkey" FOREIGN KEY ("backlogItemId") REFERENCES "BacklogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill backlogItemId from migrated Issue → BUG rows (PMS-QA-003)
UPDATE "TestCase" AS tc
SET "backlogItemId" = bi.id
FROM "BacklogItem" AS bi
WHERE tc."issueId" IS NOT NULL
  AND bi."issueId" = tc."issueId"
  AND tc."backlogItemId" IS NULL;
