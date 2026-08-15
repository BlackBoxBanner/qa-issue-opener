-- CreateEnum
CREATE TYPE "IssueSeverity" AS ENUM ('BLOCKER', 'MAJOR', 'MINOR', 'COSMETIC');

-- AlterTable
ALTER TABLE "Issue" ADD COLUMN     "expectedResult" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "actualResult" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "severity" "IssueSeverity" NOT NULL DEFAULT 'MAJOR';

-- CreateIndex
CREATE INDEX "Issue_severity_idx" ON "Issue"("severity");
