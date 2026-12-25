-- AlterTable
ALTER TABLE "Message" ALTER COLUMN "issueId" DROP NOT NULL,
ADD COLUMN "backlogItemId" TEXT,
ADD COLUMN "taskId" TEXT;

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "backlogItemId" TEXT;

-- CreateIndex
CREATE INDEX "Message_backlogItemId_createdAt_idx" ON "Message"("backlogItemId", "createdAt");

-- CreateIndex
CREATE INDEX "Message_taskId_createdAt_idx" ON "Message"("taskId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_backlogItemId_idx" ON "Notification"("backlogItemId");

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_backlogItemId_fkey" FOREIGN KEY ("backlogItemId") REFERENCES "BacklogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_backlogItemId_fkey" FOREIGN KEY ("backlogItemId") REFERENCES "BacklogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
