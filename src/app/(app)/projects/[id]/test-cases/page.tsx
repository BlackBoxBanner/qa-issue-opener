import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { canViewProjectSection } from "@/lib/project-access";
import { ServiceError } from "@/lib/services/errors";
import { getProjectAccess, getProject } from "@/lib/services/projects";
import { listTestCases } from "@/lib/services/test-cases";
import {
  TEST_CASE_PLATFORM_VALUES,
  TEST_CASE_PRIORITY_VALUES,
  TEST_CASE_STATUS_VALUES,
  type AppRole,
  type AppTestCasePlatform,
  type AppTestCasePriority,
  type AppTestCaseStatus,
} from "@/lib/types";
import {
  TestCasesListClient,
  TestCasesLoadingFallback,
} from "@/features/test-cases/test-cases-list-client";

type SearchParams = Promise<{
  status?: string;
  suite?: string;
  priority?: string;
  platform?: string;
  q?: string;
  page?: string;
}>;

export default function ProjectTestCasesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<TestCasesLoadingFallback />}>
      <ProjectTestCasesContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectTestCasesContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;

  const access = await getProjectAccess(
    { id: user.id, role: user.role as AppRole },
    id,
  ).catch((error) => {
    if (
      error instanceof ServiceError &&
      (error.status === 404 || error.status === 403)
    ) {
      notFound();
    }
    throw error;
  });

  if (!canViewProjectSection(access, "test_cases")) {
    redirect(`/projects/${id}`);
  }

  const project = await getProject(id).catch((error) => {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  });

  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const statusFilter =
    sp.status &&
    (TEST_CASE_STATUS_VALUES as readonly string[]).includes(sp.status)
      ? (sp.status as AppTestCaseStatus)
      : undefined;
  const priorityFilter =
    sp.priority &&
    (TEST_CASE_PRIORITY_VALUES as readonly string[]).includes(sp.priority)
      ? (sp.priority as AppTestCasePriority)
      : undefined;
  const platformFilter =
    sp.platform &&
    (TEST_CASE_PLATFORM_VALUES as readonly string[]).includes(sp.platform)
      ? (sp.platform as AppTestCasePlatform)
      : undefined;

  const result = await listTestCases({
    projectId: id,
    status: statusFilter,
    suite: sp.suite,
    priority: priorityFilter,
    platform: platformFilter,
    q: sp.q,
    page,
  });

  const filterSp = {
    status: sp.status,
    suite: sp.suite,
    priority: sp.priority,
    platform: sp.platform,
    q: sp.q,
  };

  return (
    <TestCasesListClient
      project={{ id: project.id, key: project.key, name: project.name }}
      testCases={result.testCases}
      total={result.total}
      page={result.page}
      totalPages={result.totalPages}
      hasPrev={result.hasPrev}
      hasNext={result.hasNext}
      suites={result.suites}
      filterBase={filterSp}
      sp={filterSp}
      userRole={user.role as AppRole}
    />
  );
}
