/*
  Warnings:

  - The `defaultScope` column on the `ProjectRepo` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "ProjectRepo" DROP COLUMN "defaultScope",
ADD COLUMN     "defaultScope" TEXT;
