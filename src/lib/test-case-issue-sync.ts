import type { PrismaClient } from "@/generated/prisma/client";
import type { AppIssueStatus, AppTestCaseStatus } from "@/lib/types";

type TestCaseDb = Pick<PrismaClient, "testCase">;

/** Linked cases pass only when the issue is Resolved; otherwise fail. */
export function statusForLinkedIssue(
  issueStatus: AppIssueStatus | string,
): AppTestCaseStatus {
  return issueStatus === "RESOLVED" ? "PASS" : "FAIL";
}

export async function setLinkedTestCasesStatus(
  db: TestCaseDb,
  args: {
    issueId: string;
    status: AppTestCaseStatus;
    updatedById: string;
  },
) {
  return db.testCase.updateMany({
    where: { issueId: args.issueId },
    data: {
      status: args.status,
      testedAt: new Date(),
      updatedById: args.updatedById,
    },
  });
}
