import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { isIssueScope } from "@/lib/types";
import {
  buildIssuesHrefFromPreferences,
  preferencesHaveIssueDefaults,
} from "@/lib/user-preferences";
import { getUserPreferences } from "@/lib/user-preferences-server";
import {
  IssuesListClient,
  IssuesLoadingFallback,
} from "./issues-list-client";

const PAGE_SIZE = 50;

type SearchParams = Promise<{
  scope?: string;
  status?: string;
  area?: string;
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
    sp.scope || sp.status || sp.area || sp.page || sp.all,
  );
  if (!hasFilterParams) {
    const prefs = await getUserPreferences(user.id);
    if (preferencesHaveIssueDefaults(prefs)) {
      redirect(buildIssuesHrefFromPreferences(prefs));
    }
  }

  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const skip = (page - 1) * PAGE_SIZE;

  const where: Record<string, unknown> = {};
  if (sp.status) where.status = sp.status;
  if (sp.area && isIssueScope(sp.area)) {
    where.scope = sp.area;
  }
  if (sp.scope === "mine" && (user.role === "QA" || user.role === "ADMIN")) {
    where.createdById = user.id;
  }
  if (sp.scope === "assigned" && (user.role === "DEVELOPER" || user.role === "ADMIN")) {
    where.assigneeId = user.id;
  }

  const filterBase = {
    scope: sp.scope,
    status: sp.status,
    area: sp.area,
    all: !sp.scope && !sp.status && !sp.area ? "1" : undefined,
  };

  const [issues, total] = await Promise.all([
    prisma.issue.findMany({
      where,
      select: {
        id: true,
        title: true,
        scope: true,
        severity: true,
        status: true,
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
      sp={{ scope: sp.scope, status: sp.status, area: sp.area }}
      userRole={user.role}
    />
  );
}
