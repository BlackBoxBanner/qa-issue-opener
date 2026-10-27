import { Suspense } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import {
  FEATURE_REQUEST_STATUS_VALUES,
  UNFINISHED_ISSUE_STATUSES,
  type AppFeatureRequestStatus,
  type AppRole,
} from "@/lib/types";
import {
  FeatureRequestsListClient,
  FeatureRequestsLoadingFallback,
} from "./feature-requests-list-client";

const PAGE_SIZE = 50;

type SearchParams = Promise<{
  status?: string;
  page?: string;
}>;

export default function FeatureRequestsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<FeatureRequestsLoadingFallback />}>
      <FeatureRequestsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function FeatureRequestsContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await auth();
  const user = session!.user;
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const skip = (page - 1) * PAGE_SIZE;
  const statusFilter =
    sp.status &&
    (FEATURE_REQUEST_STATUS_VALUES as readonly string[]).includes(sp.status)
      ? (sp.status as AppFeatureRequestStatus)
      : undefined;
  const where = statusFilter ? { status: statusFilter } : {};

  const [rows, total] = await Promise.all([
    prisma.featureRequest.findMany({
      where,
      select: {
        id: true,
        title: true,
        status: true,
        createdById: true,
        updatedAt: true,
        createdBy: { select: { name: true } },
        _count: { select: { issues: true } },
        issues: {
          where: { status: { in: UNFINISHED_ISSUE_STATUSES } },
          select: { id: true },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: PAGE_SIZE,
      skip,
    }),
    prisma.featureRequest.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <FeatureRequestsListClient
      featureRequests={rows.map((row) => ({
        id: row.id,
        title: row.title,
        status: row.status,
        createdById: row.createdById,
        updatedAt: row.updatedAt.toISOString(),
        createdBy: row.createdBy,
        unfinishedIssueCount: row.issues.length,
        _count: row._count,
      }))}
      total={total}
      page={page}
      totalPages={totalPages}
      hasPrev={page > 1}
      hasNext={page < totalPages}
      filterBase={{ status: sp.status }}
      sp={{ status: sp.status }}
      userRole={user.role as AppRole}
      userId={user.id}
    />
  );
}
