-- AlterTable
ALTER TABLE "BacklogItem" ADD COLUMN     "acceptanceCriteria" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "nonFunctionalRequirements" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "outOfScope" TEXT NOT NULL DEFAULT '';
