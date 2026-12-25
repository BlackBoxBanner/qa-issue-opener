-- CreateIndex
CREATE INDEX "ActivityLog_targetType_targetId_createdAt_idx" ON "ActivityLog"("targetType", "targetId", "createdAt");

-- CreateIndex
CREATE INDEX "BacklogItem_projectId_sprintId_rank_idx" ON "BacklogItem"("projectId", "sprintId", "rank");

-- CreateIndex
CREATE INDEX "BacklogItem_updatedAt_idx" ON "BacklogItem"("updatedAt");

-- CreateIndex
CREATE INDEX "BacklogItem_createdAt_idx" ON "BacklogItem"("createdAt");

-- CreateIndex
CREATE INDEX "BacklogItem_status_updatedAt_idx" ON "BacklogItem"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "IssueStatusHistory_issueId_createdAt_idx" ON "IssueStatusHistory"("issueId", "createdAt");

-- CreateIndex
CREATE INDEX "Sprint_state_idx" ON "Sprint"("state");

-- CreateIndex
CREATE INDEX "Task_sprintId_updatedAt_idx" ON "Task"("sprintId", "updatedAt");

-- CreateIndex
CREATE INDEX "Task_ownerId_status_updatedAt_idx" ON "Task"("ownerId", "status", "updatedAt");

-- CreateIndex
CREATE INDEX "TaskWorkLog_createdAt_idx" ON "TaskWorkLog"("createdAt");

-- CreateIndex
CREATE INDEX "Ticket_projectId_updatedAt_idx" ON "Ticket"("projectId", "updatedAt");
