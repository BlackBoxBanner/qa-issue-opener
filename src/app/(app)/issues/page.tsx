import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { getActiveDevelopers } from "@/lib/developers";
import { buildIssueListWhere } from "@/lib/issue-list-where";
import {
  buildIssuesHrefFromPreferences,
  preferencesHaveIssueDefaults,
} from "@/lib/user-preferences";
import { getUserPreferences } from "@/lib/user-preferences-server";
import type { AppRole } from "@/lib/types";
import { IssuesListClient, IssuesLoadingFallback } from "./issues-list-client";

const PAGE_SIZE = 50;

type SearchParams = Promise<{
  scope?: string;
  status?: string;
  area?: string;
  q?: string;
  severity?: string;
  assignee?: string;
  page?: string;
  all?: string;
}>;

export default function IssuesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<IssuesLoadingFallback />}>
      <IssuesContent searchParams={searchParams} />
    </Suspense>
  );
}

async function IssuesContent({ searchParams }: { searchParams: SearchParams }) {
  const session = await auth();
  const user = session!.user;
  const sp = await searchParams;

  const hasFilterParams = Boolean(
    sp.scope ||
    sp.status ||
    sp.area ||
    sp.q ||
    sp.severity ||
    sp.assignee ||
    sp.page ||
    sp.all,
  );
  if (!hasFilterParams) {
    const prefs = await getUserPreferences(user.id);
    if (preferencesHaveIssueDefaults(prefs)) {
      redirect(buildIssuesHrefFromPreferences(prefs));
    }
    redirect("/issues?scope=needs");
  }

  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const skip = (page - 1) * PAGE_SIZE;

  const where = buildIssueListWhere({
    role: user.role,
    userId: user.id,
    scope: sp.scope,
    status: sp.status,
    area: sp.area,
    q: sp.q,
    severity: sp.severity,
    assignee: sp.assignee,
  });

  const hasListFilters = Boolean(
    sp.scope || sp.status || sp.area || sp.q || sp.severity || sp.assignee,
  );

  const filterBase = {
    scope: sp.scope,
    status: sp.status,
    area: sp.area,
    q: sp.q,
    severity: sp.severity,
    assignee: sp.assignee,
    all: !hasListFilters ? "1" : undefined,
  };

  const [issues, total, developers] = await Promise.all([
    prisma.issue.findMany({
      where,
      select: {
        id: true,
        code: true,
        title: true,
        scope: true,
        severity: true,
        status: true,
        createdById: true,
        assigneeId: true,
        updatedAt: true,
        createdBy: { select: { name: true } },
        assignee: { select: { name: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: PAGE_SIZE,
      skip,
    }),
    prisma.issue.count({ where }),
    getActiveDevelopers(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <IssuesListClient
      issues={issues.map((issue) => ({
        ...issue,
        updatedAt: issue.updatedAt.toISOString(),
      }))}
      total={total}
      page={page}
      totalPages={totalPages}
      hasPrev={hasPrev}
      hasNext={hasNext}
      filterBase={filterBase}
      sp={{
        scope: sp.scope,
        status: sp.status,
        area: sp.area,
        q: sp.q,
        severity: sp.severity,
        assignee: sp.assignee,
      }}
      userRole={user.role as AppRole}
      userId={user.id}
      developers={developers}
    />
  );
}
