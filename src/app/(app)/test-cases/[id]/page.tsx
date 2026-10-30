import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { DetailLoading } from "@/components/page-loading";
import { getTestCaseDetail } from "@/lib/services/test-cases";
import { ServiceError } from "@/lib/services/errors";
import type { AppRole } from "@/lib/types";
import { TestCaseDetailClient } from "./test-case-detail-client";

export default function TestCasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <TestCaseContent params={params} />
    </Suspense>
  );
}

async function TestCaseContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;

  try {
    const testCase = await getTestCaseDetail(
      {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role as AppRole,
      },
      id,
    );

    return (
      <TestCaseDetailClient
        key={`${testCase.id}-${testCase.updatedAt}`}
        testCase={testCase}
        userRole={user.role as AppRole}
      />
    );
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
