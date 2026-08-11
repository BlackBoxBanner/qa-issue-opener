-- Replace IssueStatus enum with the new workflow values.
-- Maps legacy ACKNOWLEDGED → IN_PROGRESS.

CREATE TYPE "IssueStatus_new" AS ENUM (
  'OPEN',
  'IN_PROGRESS',
  'DEPLOY_PENDING',
  'READY_TO_SHIP',
  'RESOLVED',
  'CLOSED',
  'REOPENED'
);

ALTER TABLE "Issue" ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "Issue"
  ALTER COLUMN "status" TYPE "IssueStatus_new"
  USING (
    CASE "status"::text
      WHEN 'ACKNOWLEDGED' THEN 'IN_PROGRESS'
      WHEN 'OPEN' THEN 'OPEN'
      WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS'
      WHEN 'RESOLVED' THEN 'RESOLVED'
      WHEN 'CLOSED' THEN 'CLOSED'
      WHEN 'REOPENED' THEN 'REOPENED'
      ELSE 'OPEN'
    END
  )::"IssueStatus_new";

ALTER TABLE "IssueStatusHistory"
  ALTER COLUMN "fromStatus" TYPE "IssueStatus_new"
  USING (
    CASE "fromStatus"::text
      WHEN 'ACKNOWLEDGED' THEN 'IN_PROGRESS'
      WHEN 'OPEN' THEN 'OPEN'
      WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS'
      WHEN 'RESOLVED' THEN 'RESOLVED'
      WHEN 'CLOSED' THEN 'CLOSED'
      WHEN 'REOPENED' THEN 'REOPENED'
      ELSE NULL
    END
  )::"IssueStatus_new";

ALTER TABLE "IssueStatusHistory"
  ALTER COLUMN "toStatus" TYPE "IssueStatus_new"
  USING (
    CASE "toStatus"::text
      WHEN 'ACKNOWLEDGED' THEN 'IN_PROGRESS'
      WHEN 'OPEN' THEN 'OPEN'
      WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS'
      WHEN 'RESOLVED' THEN 'RESOLVED'
      WHEN 'CLOSED' THEN 'CLOSED'
      WHEN 'REOPENED' THEN 'REOPENED'
      ELSE 'OPEN'
    END
  )::"IssueStatus_new";

DROP TYPE "IssueStatus";
ALTER TYPE "IssueStatus_new" RENAME TO "IssueStatus";

ALTER TABLE "Issue" ALTER COLUMN "status" SET DEFAULT 'OPEN'::"IssueStatus";
