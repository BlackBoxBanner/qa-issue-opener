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

  const { rows, errors } = parseHomeStoreCsv(text);
  let created = 0;
  let skipped = 0;
  let failed = errors.length;

  for (const row of rows) {
    try {
      const existing = await prisma.testCase.findUnique({
        where: { code: row.code },
        select: { id: true },
      });
      if (existing) {
        skipped += 1;
        continue;
      }

      const testCase = await prisma.testCase.create({
        data: {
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
        },
        select: { id: true, code: true },
      });

      await recordActivity({
        actorId: user.id,
        action: "test_case.create",
        targetType: "test_case",
        targetId: testCase.id,
        summary: `Imported test case ${testCase.code}`,
      });

      created += 1;
    } catch (error) {
      failed += 1;
      errors.push({
        row: row.row,
        code: row.code,
        message:
          error instanceof Error ? error.message : "Failed to create test case",
      });
    }
  }

  if (created > 0) {
    revalidateTestCaseCaches();
  }

  return { created, skipped, failed, errors };
}
