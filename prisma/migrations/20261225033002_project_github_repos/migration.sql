-- CreateTable
CREATE TABLE "ProjectRepo" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "repo" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "defaultScope" "IssueScope",
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "installationId" TEXT,
    "tokenRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectRepo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GitHubLink" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "repoId" TEXT NOT NULL,
    "backlogItemId" TEXT,
    "taskId" TEXT,
    "kind" TEXT NOT NULL,
    "number" INTEGER,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "branch" TEXT NOT NULL DEFAULT '',
    "author" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GitHubLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProjectRepo_projectId_idx" ON "ProjectRepo"("projectId");

-- CreateIndex
CREATE INDEX "ProjectRepo_owner_repo_idx" ON "ProjectRepo"("owner", "repo");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectRepo_projectId_owner_repo_key" ON "ProjectRepo"("projectId", "owner", "repo");

-- CreateIndex
CREATE INDEX "GitHubLink_projectId_kind_idx" ON "GitHubLink"("projectId", "kind");

-- CreateIndex
CREATE INDEX "GitHubLink_backlogItemId_idx" ON "GitHubLink"("backlogItemId");

-- CreateIndex
CREATE INDEX "GitHubLink_taskId_idx" ON "GitHubLink"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "GitHubLink_repoId_kind_externalId_key" ON "GitHubLink"("repoId", "kind", "externalId");

-- AddForeignKey
ALTER TABLE "ProjectRepo" ADD CONSTRAINT "ProjectRepo_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GitHubLink" ADD CONSTRAINT "GitHubLink_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GitHubLink" ADD CONSTRAINT "GitHubLink_repoId_fkey" FOREIGN KEY ("repoId") REFERENCES "ProjectRepo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GitHubLink" ADD CONSTRAINT "GitHubLink_backlogItemId_fkey" FOREIGN KEY ("backlogItemId") REFERENCES "BacklogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GitHubLink" ADD CONSTRAINT "GitHubLink_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;
