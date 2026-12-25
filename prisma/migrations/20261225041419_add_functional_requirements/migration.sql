-- CreateTable
CREATE TABLE "FunctionalRequirement" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "funcReqId" TEXT NOT NULL,
    "workItemType" TEXT NOT NULL DEFAULT 'Functional Requirement',
    "pageModule" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "requestById" TEXT,
    "recordById" TEXT NOT NULL,
    "affectedAudience" "TicketAffectedAudience",
    "affectedAudienceOther" TEXT NOT NULL DEFAULT '',
    "affectedReach" "TicketAffectedReach",
    "affectedEmotion" "TicketAffectedEmotion",
    "screenshotUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "wireframeUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "backlogItemId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FunctionalRequirement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FunctionalRequirement_projectId_seq_idx" ON "FunctionalRequirement"("projectId", "seq");

-- CreateIndex
CREATE INDEX "FunctionalRequirement_backlogItemId_idx" ON "FunctionalRequirement"("backlogItemId");

-- CreateIndex
CREATE INDEX "FunctionalRequirement_requestById_idx" ON "FunctionalRequirement"("requestById");

-- CreateIndex
CREATE INDEX "FunctionalRequirement_recordById_idx" ON "FunctionalRequirement"("recordById");

-- CreateIndex
CREATE UNIQUE INDEX "FunctionalRequirement_projectId_funcReqId_key" ON "FunctionalRequirement"("projectId", "funcReqId");

-- AddForeignKey
ALTER TABLE "FunctionalRequirement" ADD CONSTRAINT "FunctionalRequirement_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FunctionalRequirement" ADD CONSTRAINT "FunctionalRequirement_requestById_fkey" FOREIGN KEY ("requestById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FunctionalRequirement" ADD CONSTRAINT "FunctionalRequirement_recordById_fkey" FOREIGN KEY ("recordById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FunctionalRequirement" ADD CONSTRAINT "FunctionalRequirement_backlogItemId_fkey" FOREIGN KEY ("backlogItemId") REFERENCES "BacklogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
