import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageLoading } from "@/components/page-loading";
import { prisma } from "@/lib/db";
import { canManageTestCases } from "@/lib/permissions";
import type { AppRole } from "@/lib/types";
import { NewTestCaseForm } from "@/features/test-cases/new-test-case-form";
import { testCasePrefillFromBacklog } from "@/lib/test-case-prefill";

export default function NewTestCasePage({
  searchParams,
}: {
  searchParams: Promise<{
    issueId?: string;
    taskId?: string;
    backlogItemId?: string;
    returnTo?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={<PageLoading label="Loading new test case form" rows={3} />}
    >
      <NewTestCaseContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewTestCaseContent({
  searchParams,
}: {
  searchParams: Promise<{
    issueId?: string;
    taskId?: string;
    backlogItemId?: string;
    returnTo?: string;
  }>;
}) {
  const session = await auth();
  const role = session?.user?.role as AppRole | undefined;
  if (!role || !canManageTestCases(role)) {
    redirect("/test-cases");
  }

  const {
    issueId: rawIssueId,
    taskId: rawTaskId,
    backlogItemId: rawBacklogItemId,
    returnTo: rawReturnTo,
  } = await searchParams;
  const returnTo =
    rawReturnTo?.startsWith("/") && !rawReturnTo.startsWith("//")
      ? rawReturnTo
      : "";
  let prefillTitle = "";
  let prefillExpected = "";
  const issueId = rawIssueId?.trim() || "";
  const backlogItemId = rawBacklogItemId?.trim() || "";
  let initialIssue: { id: string; code: string; title: string } | null = null;
  let initialBacklogItem: {
    id: string;
    code: string;
    title: string;
    issueId: string | null;
  } | null = null;

  if (backlogItemId) {
    const item = await prisma.backlogItem.findUnique({
      where: { id: backlogItemId },
      select: {
        id: true,
        code: true,
        title: true,
        issueId: true,
        kind: true,
        expectedResult: true,
        functionalRequirements: true,
      },
    });
    if (item) {
      initialBacklogItem = {
        id: item.id,
        code: item.code,
        title: item.title,
        issueId: item.issueId,
      };
      const prefill = testCasePrefillFromBacklog(item);
      prefillTitle = prefill.title;
      prefillExpected = prefill.expectedResult;
    }
  }
  if (!initialBacklogItem && issueId) {
    const fromIssue = await prisma.backlogItem.findFirst({
      where: { issueId },
      select: { id: true, code: true, title: true, issueId: true },
    });
    if (fromIssue) {
      initialBacklogItem = fromIssue;
    } else {
      const issue = await prisma.issue.findUnique({
        where: { id: issueId },
        select: { id: true, code: true, title: true },
      });
      if (issue) initialIssue = issue;
    }
  }

  return (
    <NewTestCaseForm
      initialIssue={initialIssue}
      initialTaskId={rawTaskId?.trim() || ""}
      initialBacklogItemId={initialBacklogItem?.id ?? backlogItemId}
      initialBacklogItem={initialBacklogItem}
      initialTitle={prefillTitle}
      initialExpectedResult={prefillExpected}
      returnTo={returnTo}
    />
  );
}
