-- CreateEnum
CREATE TYPE "TaskKind" AS ENUM ('DEV', 'QA');

-- AlterTable
ALTER TABLE "Sprint" ADD COLUMN "number" INTEGER;
ALTER TABLE "Sprint" ADD COLUMN "nextTaskSeq" INTEGER NOT NULL DEFAULT 0;

WITH numbered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (PARTITION BY "projectId" ORDER BY "startDate" ASC, "createdAt" ASC) AS n
  FROM "Sprint"
)
UPDATE "Sprint" AS s
SET "number" = numbered.n
FROM numbered
WHERE s.id = numbered.id;

ALTER TABLE "Sprint" ALTER COLUMN "number" SET NOT NULL;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN "code" TEXT;
ALTER TABLE "Task" ADD COLUMN "kind" "TaskKind" NOT NULL DEFAULT 'DEV';
ALTER TABLE "Task" ADD COLUMN "title" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Task" ADD COLUMN "relatedLinks" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Task" ADD COLUMN "effort" INTEGER;

UPDATE "Task" AS t
SET
  "effort" = COALESCE(t."developerEffort", t."qaEffort"),
  "kind" = CASE
    WHEN t."qaEffort" IS NOT NULL AND t."developerEffort" IS NULL THEN 'QA'::"TaskKind"
    ELSE 'DEV'::"TaskKind"
  END;

WITH sequenced AS (
  SELECT
    t.id,
    t."projectId",
    s."number" AS sprint_number,
    ROW_NUMBER() OVER (PARTITION BY t."sprintId" ORDER BY t."createdAt" ASC, t.id ASC) AS seq
  FROM "Task" t
  JOIN "Sprint" s ON s.id = t."sprintId"
)
UPDATE "Task" AS t
SET "code" = 'SP' || sequenced.sprint_number || '-Task-' || LPAD(sequenced.seq::text, 3, '0')
FROM sequenced
WHERE t.id = sequenced.id;

UPDATE "Sprint" AS s
SET "nextTaskSeq" = COALESCE((
  SELECT COUNT(*) FROM "Task" t WHERE t."sprintId" = s.id
), 0);

ALTER TABLE "Task" ALTER COLUMN "code" SET NOT NULL;

-- DropIndex
DROP INDEX IF EXISTS "Task_backlogItemId_one_active";

-- CreateIndex
CREATE UNIQUE INDEX "Sprint_projectId_number_key" ON "Sprint"("projectId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Task_projectId_code_key" ON "Task"("projectId", "code");

-- At most one active task per actor on a backlog item
CREATE UNIQUE INDEX "Task_backlogItemId_ownerId_one_active" ON "Task"("backlogItemId", "ownerId") WHERE "status" IN ('TODO', 'IN_PROGRESS', 'IN_QA', 'FAILED_QA');
