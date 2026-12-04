-- AlterTable
ALTER TABLE "Issue" ADD COLUMN "startDate" DATE,
ADD COLUMN "dueDate" DATE;

-- CreateIndex
CREATE INDEX "Issue_dueDate_idx" ON "Issue"("dueDate");