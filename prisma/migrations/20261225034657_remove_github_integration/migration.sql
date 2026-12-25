/*
  Warnings:

  - You are about to drop the `GitHubLink` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ProjectRepo` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "GitHubLink" DROP CONSTRAINT "GitHubLink_backlogItemId_fkey";

-- DropForeignKey
ALTER TABLE "GitHubLink" DROP CONSTRAINT "GitHubLink_projectId_fkey";

-- DropForeignKey
ALTER TABLE "GitHubLink" DROP CONSTRAINT "GitHubLink_repoId_fkey";

-- DropForeignKey
ALTER TABLE "GitHubLink" DROP CONSTRAINT "GitHubLink_taskId_fkey";

-- DropForeignKey
ALTER TABLE "ProjectRepo" DROP CONSTRAINT "ProjectRepo_projectId_fkey";

-- DropTable
DROP TABLE "GitHubLink";

-- DropTable
DROP TABLE "ProjectRepo";
