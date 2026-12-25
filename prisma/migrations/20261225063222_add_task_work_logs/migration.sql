-- CreateEnum
CREATE TYPE "TaskWorkLogAction" AS ENUM ('DEV_HANDOFF', 'DEV_COMPLETE', 'QA_PASS', 'QA_FAIL', 'QA_RESEND_TO_DEV', 'LOG_EFFORT');

-- CreateTable
CREATE TABLE "TaskWorkLog" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "backlogItemId" TEXT NOT NULL,
    "sprintId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "action" "TaskWorkLogAction" NOT NULL,
    "effortMinutes" INTEGER NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "round" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskWorkLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TaskWorkLog_taskId_createdAt_idx" ON "TaskWorkLog"("taskId", "createdAt");

-- CreateIndex
CREATE INDEX "TaskWorkLog_backlogItemId_createdAt_idx" ON "TaskWorkLog"("backlogItemId", "createdAt");

-- CreateIndex
CREATE INDEX "TaskWorkLog_projectId_createdAt_idx" ON "TaskWorkLog"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "TaskWorkLog_actorId_createdAt_idx" ON "TaskWorkLog"("actorId", "createdAt");

-- AddForeignKey
ALTER TABLE "TaskWorkLog" ADD CONSTRAINT "TaskWorkLog_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskWorkLog" ADD CONSTRAINT "TaskWorkLog_backlogItemId_fkey" FOREIGN KEY ("backlogItemId") REFERENCES "BacklogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskWorkLog" ADD CONSTRAINT "TaskWorkLog_sprintId_fkey" FOREIGN KEY ("sprintId") REFERENCES "Sprint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskWorkLog" ADD CONSTRAINT "TaskWorkLog_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskWorkLog" ADD CONSTRAINT "TaskWorkLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
