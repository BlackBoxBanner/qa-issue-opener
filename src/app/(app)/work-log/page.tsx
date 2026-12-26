import { Suspense } from "react";
import { auth } from "@/auth";
import { PageLoading } from "@/components/page-loading";
import { WorkLogClient } from "@/features/work-log/work-log-client";
import { getWorkLogReport } from "@/lib/services/work-logs";

type SearchParams = Promise<{
  from?: string;
  to?: string;
  project?: string;
  actor?: string;
  role?: string;
  page?: string;
}>;

export default function WorkLogPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageLoading label="Loading work time" />}>
      <WorkLogContent searchParams={searchParams} />
    </Suspense>
  );
}

async function WorkLogContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await auth();
  const user = session!.user;
  const sp = await searchParams;
  const from = sp.from?.trim() || "";
  const to = sp.to?.trim() || "";
  const projectId = sp.project?.trim() || "";
  const actorId = sp.actor?.trim() || "";
  const role = sp.role?.trim() || "";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const report = await getWorkLogReport(user.id, {
    from: from || undefined,
    to: to || undefined,
    projectId: projectId || undefined,
    actorId: actorId || undefined,
    role: role || undefined,
    page,
  });

  return (
    <WorkLogClient
      key={`${from}|${to}`}
      report={report}
      currentUserId={user.id}
      filters={{ from, to, projectId, actorId, role }}
    />
  );
}
