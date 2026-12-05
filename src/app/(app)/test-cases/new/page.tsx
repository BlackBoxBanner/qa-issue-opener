import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageLoading } from "@/components/page-loading";
import { prisma } from "@/lib/db";
import { canManageTestCases } from "@/lib/permissions";
import type { AppRole } from "@/lib/types";
import { NewTestCaseForm } from "@/features/test-cases/new-test-case-form";

export default function NewTestCasePage({
  searchParams,
}: {
  searchParams: Promise<{ issueId?: string }>;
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
  searchParams: Promise<{ issueId?: string }>;
}) {
  const session = await auth();
  const role = session?.user?.role as AppRole | undefined;
  if (!role || !canManageTestCases(role)) {
    redirect("/test-cases");
  }

  const { issueId: rawIssueId } = await searchParams;
  const issueId = rawIssueId?.trim() || "";
  let initialIssue: { id: string; code: string; title: string } | null = null;
  if (issueId) {
    const issue = await prisma.issue.findUnique({
      where: { id: issueId },
      select: { id: true, code: true, title: true },
    });
    if (issue) {
      initialIssue = issue;
    }
  }

  return <NewTestCaseForm initialIssue={initialIssue} />;
}
