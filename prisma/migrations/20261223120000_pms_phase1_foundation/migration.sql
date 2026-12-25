-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'NEEDS_INFO', 'ACKNOWLEDGED', 'TRIAGED', 'SENT_TO_BACKLOG', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TicketType" AS ENUM ('INCIDENT', 'REQUEST');

-- CreateEnum
CREATE TYPE "BacklogItemKind" AS ENUM ('PBI', 'BUG');

-- CreateEnum
CREATE TYPE "WorkSeverity" AS ENUM ('COSMETIC', 'LOW', 'MEDIUM', 'HIGH', 'BLOCKER');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'MANAGEMENT';

-- CreateTable
CREATE TABLE "Workspace" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Workspace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" "ProjectStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ticket" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "openedById" TEXT NOT NULL,
    "acknowledgedById" TEXT,
    "acknowledgedAt" TIMESTAMP(3),
    "acknowledgementEffort" INTEGER,
    "analysisNotes" TEXT NOT NULL DEFAULT '',
    "ticketType" "TicketType",
    "severity" "WorkSeverity",
    "backlogItemId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ticket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BacklogItem" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "kind" "BacklogItemKind" NOT NULL,
    "code" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "rank" INTEGER NOT NULL DEFAULT 0,
    "severity" "WorkSeverity",
    "storyPoints" INTEGER,
    "effortEstimate" INTEGER,
    "functionalRequirements" TEXT NOT NULL DEFAULT '',
    "userStory" TEXT NOT NULL DEFAULT '',
    "reproductionSteps" TEXT NOT NULL DEFAULT '',
    "expectedResult" TEXT NOT NULL DEFAULT '',
    "actualResult" TEXT NOT NULL DEFAULT '',
    "mediaUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "scope" "IssueScope",
    "findings" TEXT NOT NULL DEFAULT '',
    "status" "IssueStatus" NOT NULL DEFAULT 'OPEN',
    "createdById" TEXT NOT NULL,
    "assigneeId" TEXT,
    "issueId" TEXT,
    "epicId" TEXT,
    "sprintId" TEXT,
    "sprintCompletedId" TEXT,
    "releaseId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BacklogItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Project_workspaceId_idx" ON "Project"("workspaceId");

-- CreateIndex
CREATE INDEX "Project_status_idx" ON "Project"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Project_workspaceId_key_key" ON "Project"("workspaceId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "Ticket_backlogItemId_key" ON "Ticket"("backlogItemId");

-- CreateIndex
CREATE INDEX "Ticket_projectId_status_idx" ON "Ticket"("projectId", "status");

-- CreateIndex
CREATE INDEX "Ticket_openedById_idx" ON "Ticket"("openedById");

-- CreateIndex
CREATE INDEX "Ticket_status_idx" ON "Ticket"("status");

-- CreateIndex
CREATE UNIQUE INDEX "BacklogItem_code_key" ON "BacklogItem"("code");

-- CreateIndex
CREATE UNIQUE INDEX "BacklogItem_seq_key" ON "BacklogItem"("seq");

-- CreateIndex
CREATE UNIQUE INDEX "BacklogItem_issueId_key" ON "BacklogItem"("issueId");

-- CreateIndex
CREATE INDEX "BacklogItem_projectId_rank_idx" ON "BacklogItem"("projectId", "rank");

-- CreateIndex
CREATE INDEX "BacklogItem_projectId_kind_idx" ON "BacklogItem"("projectId", "kind");

-- CreateIndex
CREATE INDEX "BacklogItem_sprintId_idx" ON "BacklogItem"("sprintId");

-- CreateIndex
CREATE INDEX "BacklogItem_createdById_idx" ON "BacklogItem"("createdById");

-- CreateIndex
CREATE INDEX "BacklogItem_assigneeId_idx" ON "BacklogItem"("assigneeId");

-- CreateIndex
CREATE INDEX "BacklogItem_status_idx" ON "BacklogItem"("status");

-- CreateIndex
CREATE INDEX "BacklogItem_severity_idx" ON "BacklogItem"("severity");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_acknowledgedById_fkey" FOREIGN KEY ("acknowledgedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_backlogItemId_fkey" FOREIGN KEY ("backlogItemId") REFERENCES "BacklogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BacklogItem" ADD CONSTRAINT "BacklogItem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BacklogItem" ADD CONSTRAINT "BacklogItem_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BacklogItem" ADD CONSTRAINT "BacklogItem_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BacklogItem" ADD CONSTRAINT "BacklogItem_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "Issue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Seed single workspace + default project (PMS-WS-001, PMS-PRJ-001)
INSERT INTO "Workspace" ("id", "name", "createdAt", "updatedAt")
VALUES ('ws_default', 'QA Issue Opener', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "Project" ("id", "workspaceId", "key", "name", "description", "status", "createdAt", "updatedAt")
VALUES ('prj_default', 'ws_default', 'DEFAULT', 'Default', '', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Issue → BacklogItem BUG; codes and seq unchanged (PMS-BL-010)
-- Severity: MINOR→LOW, MAJOR→MEDIUM; COSMETIC/BLOCKER unchanged (PMS-BL-011)
INSERT INTO "BacklogItem" (
    "id",
    "projectId",
    "kind",
    "code",
    "seq",
    "title",
    "description",
    "rank",
    "severity",
    "storyPoints",
    "effortEstimate",
    "functionalRequirements",
    "userStory",
    "reproductionSteps",
    "expectedResult",
    "actualResult",
    "mediaUrls",
    "scope",
    "findings",
    "status",
    "createdById",
    "assigneeId",
    "issueId",
    "createdAt",
    "updatedAt"
)
SELECT
    'bli_' || i."id",
    'prj_default',
    'BUG'::"BacklogItemKind",
    i."code",
    i."seq",
    i."title",
    i."description",
    i."seq",
    CASE i."severity"
        WHEN 'MINOR' THEN 'LOW'::"WorkSeverity"
        WHEN 'MAJOR' THEN 'MEDIUM'::"WorkSeverity"
        WHEN 'COSMETIC' THEN 'COSMETIC'::"WorkSeverity"
        WHEN 'BLOCKER' THEN 'BLOCKER'::"WorkSeverity"
        ELSE NULL
    END,
    NULL,
    NULL,
    '',
    '',
    i."reproductionSteps",
    i."expectedResult",
    i."actualResult",
    i."mediaUrls",
    i."scope",
    '',
    i."status",
    i."createdById",
    i."assigneeId",
    i."id",
    i."createdAt",
    i."updatedAt"
FROM "Issue" i;

-- Synthetic tickets already on the backlog (optional per PMS-BL-010)
INSERT INTO "Ticket" (
    "id",
    "projectId",
    "title",
    "description",
    "status",
    "openedById",
    "acknowledgedById",
    "acknowledgedAt",
    "acknowledgementEffort",
    "analysisNotes",
    "ticketType",
    "severity",
    "backlogItemId",
    "createdAt",
    "updatedAt"
)
SELECT
    'tkt_' || i."id",
    'prj_default',
    i."title",
    i."description",
    'SENT_TO_BACKLOG'::"TicketStatus",
    i."createdById",
    i."assigneeId",
    i."acknowledgedAt",
    NULL,
    '',
    'INCIDENT'::"TicketType",
    CASE i."severity"
        WHEN 'MINOR' THEN 'LOW'::"WorkSeverity"
        WHEN 'MAJOR' THEN 'MEDIUM'::"WorkSeverity"
        WHEN 'COSMETIC' THEN 'COSMETIC'::"WorkSeverity"
        WHEN 'BLOCKER' THEN 'BLOCKER'::"WorkSeverity"
        ELSE NULL
    END,
    'bli_' || i."id",
    i."createdAt",
    i."updatedAt"
FROM "Issue" i;
