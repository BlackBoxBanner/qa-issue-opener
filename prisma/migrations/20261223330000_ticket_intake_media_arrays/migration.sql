-- Replace single intake URLs with arrays (preserve existing data).

ALTER TABLE "Ticket" ADD COLUMN "screenshotUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Ticket" ADD COLUMN "wireframeUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Ticket" ADD COLUMN "videoUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "Ticket"
SET
  "screenshotUrls" = CASE
    WHEN BTRIM("screenshotUrl") <> '' THEN ARRAY["screenshotUrl"]
    ELSE ARRAY[]::TEXT[]
  END,
  "wireframeUrls" = CASE
    WHEN BTRIM("wireframeUrl") <> '' THEN ARRAY["wireframeUrl"]
    ELSE ARRAY[]::TEXT[]
  END,
  "videoUrls" = CASE
    WHEN BTRIM("videoUrl") <> '' THEN ARRAY["videoUrl"]
    ELSE ARRAY[]::TEXT[]
  END;

ALTER TABLE "Ticket" DROP COLUMN "screenshotUrl";
ALTER TABLE "Ticket" DROP COLUMN "wireframeUrl";
ALTER TABLE "Ticket" DROP COLUMN "videoUrl";