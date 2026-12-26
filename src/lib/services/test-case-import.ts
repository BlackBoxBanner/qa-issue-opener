import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { canManageTestCases, type SessionUser } from "@/lib/permissions";
import { revalidateTestCaseCaches } from "@/lib/revalidate-issues";
import {
  parseHomeStoreCsv,
  type TestCaseCsvParseError,
} from "@/lib/test-case-csv";
import { ServiceError } from "@/lib/services/errors";

export type ImportTestCasesResult = {
  created: number;
  skipped: number;
  failed: number;
  errors: TestCaseCsvParseError[];
};

export async function importTestCases(
  user: SessionUser,
  csvText: string,
): Promise<ImportTestCasesResult> {
  if (!canManageTestCases(user.role)) {
    throw new ServiceError("Only QA and admins can import test cases", 403);
  }

  const text = csvText?.trim();
  if (!text) {
    throw new ServiceError("CSV content is required", 400);
  }

  let parsed;
  try {
    parsed = parseHomeStoreCsv(text);
  } catch (error) {
    return {
      created: 0,
      skipped: 0,
      failed: 1,
      errors: [
        {
          row: 0,
          message:
            error instanceof Error ? error.message : "Failed to parse CSV",
        },
      ],
    };
  }
  const { rows, errors } = parsed;
  let created = 0;
  let skipped = 0;
  let failed = errors.length;

  if (rows.length > 0) {
    const uniqueCodes = [...new Set(rows.map((r) => r.code))];
    const existingRows = await prisma.testCase.findMany({
      where: { code: { in: uniqueCodes } },
      select: { code: true },
    });
    const existingCodes = new Set(existingRows.map((r) => r.code));
    const seenInBatch = new Set<string>();

    const toCreate: Array<{
      code: string;
      feature: string | null;
      page: string | null;
      title: string;
      suite: string;
      precondition: string;
      steps: string;
      expectedResult: string;
      actualResult: string;
      remarks: string;
      status: (typeof rows)[number]["status"];
      priority: (typeof rows)[number]["priority"];
      platform: (typeof rows)[number]["platform"];
      sortOrder: number;
      testedAt: Date | null;
      createdById: string;
      updatedById: string;
    }> = [];

    for (const row of rows) {
      if (existingCodes.has(row.code) || seenInBatch.has(row.code)) {
        skipped += 1;
        continue;
      }
      seenInBatch.add(row.code);
      toCreate.push({
        code: row.code,
        feature: row.feature,
        page: row.page,
        title: row.title,
        suite: row.suite,
        precondition: row.precondition,
        steps: row.steps,
        expectedResult: row.expectedResult,
        actualResult: row.actualResult,
        remarks: row.remarks,
        status: row.status,
        priority: row.priority,
        platform: row.platform,
        sortOrder: row.sortOrder,
        testedAt: row.testedAt ? new Date(row.testedAt) : null,
        createdById: user.id,
        updatedById: user.id,
      });
    }

    if (toCreate.length > 0) {
      try {
        const result = await prisma.testCase.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
        created = result.count;
        skipped += toCreate.length - result.count;

        if (created > 0) {
          await recordActivity({
            actorId: user.id,
            action: "test_case.create",
            targetType: "test_case",
            summary: `Imported ${created} test case(s) from CSV`,
          });
        }
      } catch (error) {
        failed += toCreate.length;
        errors.push({
          row: 0,
          code: "",
          message:
            error instanceof Error
              ? error.message
              : "Failed to bulk create test cases",
        });
      }
    }
  }

  if (created > 0) {
    revalidateTestCaseCaches();
  }

  return { created, skipped, failed, errors };
}
