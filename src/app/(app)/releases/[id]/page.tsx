import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { ReleaseDetailClient } from "@/features/releases/release-detail-client";
import type {
  ReleaseAssignedItem,
  ReleaseAssignedTask,
  ReleaseCandidateItem,
  ReleaseDetail,
} from "@/features/releases/release-types";
import { DetailLoading } from "@/components/page-loading";
import { ServiceError } from "@/lib/services/errors";
import { getRelease } from "@/lib/services/releases";
import type { AppRole } from "@/lib/types";

export default function ReleasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <ReleaseContent params={params} />
    </Suspense>
  );
}

async function ReleaseContent({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;

  let result;
  try {
    result = await getRelease(id);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  return (
    <ReleaseDetailClient
      release={result.release as ReleaseDetail}
      tasks={result.tasks as ReleaseAssignedTask[]}
      items={result.items as ReleaseAssignedItem[]}
      candidateTasks={result.candidates.tasks as ReleaseAssignedTask[]}
      candidateItems={result.candidates.items as ReleaseCandidateItem[]}
      userRole={user.role as AppRole}
    />
  );
}
