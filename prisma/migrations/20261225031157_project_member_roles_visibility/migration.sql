-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'MEMBER';

-- AlterTable
ALTER TABLE "ProjectMember" ADD COLUMN     "customRoleName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "role" "Role" NOT NULL DEFAULT 'DEVELOPER',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "visibleSections" TEXT[] DEFAULT ARRAY['tickets', 'backlog', 'sprints', 'board', 'releases', 'test_cases']::TEXT[];
