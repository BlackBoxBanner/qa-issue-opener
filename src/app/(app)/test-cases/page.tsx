import { Suspense } from "react";
import { auth } from "@/auth";
import { listTestCases } from "@/lib/services/test-cases";
import {
  TEST_CASE_STATUS_VALUES,
  type AppRole,
  type AppTestCaseStatus,
} from "@/lib/types";
import {
  TestCasesListClient,
  TestCasesLoadingFallback,
} from "./test-cases-list-client";

type SearchParams = Promise<{
  status?: string;
  suite?: string;
  q?: string;
  page?: string;
}>;

export default function TestCasesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<TestCasesLoadingFallback />}>
      <TestCasesContent searchParams={searchParams} />
    </Suspense>
  );
}

async function TestCasesContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await auth();
  const user = session!.user;
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const statusFilter =
    sp.status &&
    (TEST_CASE_STATUS_VALUES as readonly string[]).includes(sp.status)
      ? (sp.status as AppTestCaseStatus)
      : undefined;

  const result = await listTestCases({
    status: statusFilter,
    suite: sp.suite,
    q: sp.q,
    page,
  });

  return (
    <TestCasesListClient
      testCases={result.testCases}
      total={result.total}
      page={result.page}
      totalPages={result.totalPages}
      hasPrev={result.hasPrev}
      hasNext={result.hasNext}
      suites={result.suites}
      filterBase={{ status: sp.status, suite: sp.suite, q: sp.q }}
      sp={{ status: sp.status, suite: sp.suite, q: sp.q }}
      userRole={user.role as AppRole}
    />
  );
}
