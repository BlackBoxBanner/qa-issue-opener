-- AlterTable: add short-code columns (nullable during backfill)
ALTER TABLE "Issue" ADD COLUMN "seq" INTEGER;
ALTER TABLE "Issue" ADD COLUMN "code" TEXT;

-- CreateTable: one-row allocator for Issue.seq
CREATE TABLE "IssueCodeCounter" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nextSeq" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "IssueCodeCounter_pkey" PRIMARY KEY ("id")
);

INSERT INTO "IssueCodeCounter" ("id", "nextSeq") VALUES (1, 0);

-- Mirror of src/lib/issue-code.ts formatIssueCode
CREATE OR REPLACE FUNCTION format_issue_code(seq INTEGER)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  alphabet TEXT := 'aAbBcCdDeEfFgGhHiIjJkKlLmMnNoOpPqQrRsStTuUvVwWxXyYzZ';
  numeric_max INTEGER := 9999;
  block_size INTEGER := 999;
  radix INTEGER := 52;
  offset_val INTEGER;
  block_index INTEGER;
  within_block INTEGER;
  length INTEGER;
  capacity INTEGER;
  start_idx INTEGER;
  value INTEGER;
  prefix TEXT;
  digit INTEGER;
BEGIN
  IF seq IS NULL OR seq < 1 THEN
    RAISE EXCEPTION 'Issue seq must be a positive integer, got %', seq;
  END IF;

  IF seq <= numeric_max THEN
    RETURN 'iss-' || lpad(seq::TEXT, 4, '0');
  END IF;

  offset_val := seq - numeric_max - 1;
  block_index := offset_val / block_size;
  within_block := (offset_val % block_size) + 1;

  length := 1;
  capacity := radix;
  start_idx := 0;

  WHILE block_index >= start_idx + capacity LOOP
    start_idx := start_idx + capacity;
    length := length + 1;
    capacity := capacity * radix;
  END LOOP;

  value := block_index - start_idx;
  prefix := '';
  FOR i IN 1..length LOOP
    digit := value % radix;
    prefix := substr(alphabet, digit + 1, 1) || prefix;
    value := value / radix;
  END LOOP;

  RETURN prefix || lpad(within_block::TEXT, 3, '0');
END;
$$;

-- Backfill seq by creation order
WITH numbered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, id ASC)::INTEGER AS seq
  FROM "Issue"
)
UPDATE "Issue" AS i
SET seq = numbered.seq
FROM numbered
WHERE i.id = numbered.id;

-- Fill codes from seq
UPDATE "Issue"
SET code = format_issue_code(seq)
WHERE seq IS NOT NULL;

-- Set counter to current max seq
UPDATE "IssueCodeCounter"
SET "nextSeq" = COALESCE((SELECT MAX(seq) FROM "Issue"), 0)
WHERE id = 1;

-- Make columns required
ALTER TABLE "Issue" ALTER COLUMN "seq" SET NOT NULL;
ALTER TABLE "Issue" ALTER COLUMN "code" SET NOT NULL;

-- Unique indexes (case-sensitive for code; Postgres text default)
CREATE UNIQUE INDEX "Issue_seq_key" ON "Issue"("seq");
CREATE UNIQUE INDEX "Issue_code_key" ON "Issue"("code");

DROP FUNCTION format_issue_code(INTEGER);
