-- AlterTable
ALTER TABLE "TestCase" ADD COLUMN "feature" TEXT;
ALTER TABLE "TestCase" ADD COLUMN "page" TEXT;

-- CreateIndex
CREATE INDEX "TestCase_feature_page_idx" ON "TestCase"("feature", "page");

-- Backfill only intentional Feature-Page-NN codes (Ads-Home, Chat-Home).
-- Leave hyphenated names like Hero-banner-01, Sign-in-01, menu-profile-01 alone.
UPDATE "TestCase"
SET
  "feature" = split_part("code", '-', 1),
  "page" = split_part("code", '-', 2)
WHERE
  "code" ~ '^(Ads|Chat)-Home-[0-9]+$';
