-- AlterTable
ALTER TABLE "Issue" ADD COLUMN "mediaUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Migrate existing single media URL into the array
UPDATE "Issue"
SET "mediaUrls" = ARRAY["mediaUrl"]
WHERE "mediaUrl" IS NOT NULL AND "mediaUrl" <> '';

-- DropTable column
ALTER TABLE "Issue" DROP COLUMN "mediaUrl";
