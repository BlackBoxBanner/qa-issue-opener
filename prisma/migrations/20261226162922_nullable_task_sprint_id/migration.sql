-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "nextTaskSeq" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Task" ALTER COLUMN "sprintId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "TaskWorkLog" ALTER COLUMN "sprintId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");
