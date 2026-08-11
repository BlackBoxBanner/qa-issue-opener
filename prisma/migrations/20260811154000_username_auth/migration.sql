-- Convert User.email → User.username
ALTER TABLE "User" ADD COLUMN "username" TEXT;

UPDATE "User"
SET "username" = lower(split_part("email", '@', 1))
WHERE "username" IS NULL;

-- Resolve any duplicate usernames by appending a short id suffix
WITH ranked AS (
  SELECT id, username, ROW_NUMBER() OVER (PARTITION BY username ORDER BY "createdAt") AS rn
  FROM "User"
)
UPDATE "User" u
SET username = u.username || '_' || substring(u.id from 1 for 4)
FROM ranked r
WHERE u.id = r.id AND r.rn > 1;

ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_email_key";
DROP INDEX IF EXISTS "User_email_key";
ALTER TABLE "User" DROP COLUMN "email";
