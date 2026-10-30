-- Delete feature-request notifications before dropping FKs/enum values
DELETE FROM "Notification"
WHERE "type"::text IN ('FEATURE_REQUEST_CREATED', 'FEATURE_REQUEST_STATUS_CHANGED')
   OR "featureRequestId" IS NOT NULL;

-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT IF EXISTS "Notification_featureRequestId_fkey";
ALTER TABLE "Issue" DROP CONSTRAINT IF EXISTS "Issue_featureRequestId_fkey";
ALTER TABLE "FeatureRequest" DROP CONSTRAINT IF EXISTS "FeatureRequest_createdById_fkey";

-- DropIndex
DROP INDEX IF EXISTS "Notification_featureRequestId_idx";
DROP INDEX IF EXISTS "Issue_featureRequestId_idx";

-- AlterTable
ALTER TABLE "Notification" DROP COLUMN IF EXISTS "featureRequestId";
ALTER TABLE "Issue" DROP COLUMN IF EXISTS "featureRequestId";

-- DropTable
DROP TABLE IF EXISTS "FeatureRequest";

-- DropEnum
DROP TYPE IF EXISTS "FeatureRequestStatus";

-- Recreate NotificationType without feature-request values
CREATE TYPE "NotificationType_new" AS ENUM (
  'ISSUE_CREATED',
  'ISSUE_ACKNOWLEDGED',
  'ISSUE_STATUS_CHANGED',
  'ISSUE_REOPENED',
  'ISSUE_ASSIGNED',
  'CHAT_MESSAGE'
);

ALTER TABLE "Notification"
  ALTER COLUMN "type" TYPE "NotificationType_new"
  USING ("type"::text::"NotificationType_new");

DROP TYPE "NotificationType";
ALTER TYPE "NotificationType_new" RENAME TO "NotificationType";
