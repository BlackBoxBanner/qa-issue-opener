-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "sprintCadenceEndDate" DATE,
ADD COLUMN     "sprintCadenceRepeatEveryDays" INTEGER,
ADD COLUMN     "sprintCadenceStartDate" DATE,
ADD COLUMN     "sprintCadenceStartNumber" INTEGER;
