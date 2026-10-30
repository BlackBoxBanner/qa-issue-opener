-- CreateEnum
CREATE TYPE "TestCaseStatus" AS ENUM ('NOT_RUN', 'PASS', 'WARNING', 'FAIL', 'SKIP', 'BLOCKED');

-- CreateEnum
CREATE TYPE "TestCasePriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "TestCasePlatform" AS ENUM ('ALL', 'DESKTOP', 'MOBILE');

-- CreateTable
CREATE TABLE "TestCase" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "suite" TEXT NOT NULL,
    "precondition" TEXT NOT NULL DEFAULT '',
    "steps" TEXT NOT NULL DEFAULT '',
    "expectedResult" TEXT NOT NULL DEFAULT '',
    "actualResult" TEXT NOT NULL DEFAULT '',
    "remarks" TEXT NOT NULL DEFAULT '',
    "status" "TestCaseStatus" NOT NULL DEFAULT 'NOT_RUN',
    "priority" "TestCasePriority" NOT NULL DEFAULT 'MEDIUM',
    "platform" "TestCasePlatform" NOT NULL DEFAULT 'ALL',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "testedAt" TIMESTAMP(3),
    "issueId" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TestCase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TestCase_code_key" ON "TestCase"("code");

-- CreateIndex
CREATE INDEX "TestCase_suite_idx" ON "TestCase"("suite");

-- CreateIndex
CREATE INDEX "TestCase_status_idx" ON "TestCase"("status");

-- CreateIndex
CREATE INDEX "TestCase_priority_idx" ON "TestCase"("priority");

-- CreateIndex
CREATE INDEX "TestCase_platform_idx" ON "TestCase"("platform");

-- CreateIndex
CREATE INDEX "TestCase_issueId_idx" ON "TestCase"("issueId");

-- CreateIndex
CREATE INDEX "TestCase_createdById_idx" ON "TestCase"("createdById");

-- CreateIndex
CREATE INDEX "TestCase_updatedById_idx" ON "TestCase"("updatedById");

-- CreateIndex
CREATE INDEX "TestCase_suite_sortOrder_idx" ON "TestCase"("suite", "sortOrder");

-- CreateIndex
CREATE INDEX "TestCase_updatedAt_idx" ON "TestCase"("updatedAt");

-- AddForeignKey
ALTER TABLE "TestCase" ADD CONSTRAINT "TestCase_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestCase" ADD CONSTRAINT "TestCase_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestCase" ADD CONSTRAINT "TestCase_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "Issue"("id") ON DELETE SET NULL ON UPDATE CASCADE;
