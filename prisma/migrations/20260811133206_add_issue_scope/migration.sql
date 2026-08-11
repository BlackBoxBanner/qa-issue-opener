-- CreateEnum
CREATE TYPE "IssueScope" AS ENUM ('BACKEND', 'STOREFRONT', 'OTHER');

-- AlterTable
ALTER TABLE "Issue" ADD COLUMN     "scope" "IssueScope" NOT NULL DEFAULT 'OTHER';

-- CreateIndex
CREATE INDEX "Issue_scope_idx" ON "Issue"("scope");
