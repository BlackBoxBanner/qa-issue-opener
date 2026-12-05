import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { formatCalendarDateString } from "@/lib/bangkok-calendar";
import { prisma } from "@/lib/db";
import { getActiveDevelopers } from "@/lib/developers";
import { canonicalizeIssueListFilters } from "@/lib/issue-list-filters";
import { buildIssueListWhere } from "@/lib/issue-list-where";
import {
  buildIssuesHrefFromPreferences,
  preferencesHaveIssueDefaults,
} from "@/lib/user-preferences";
import { getUserPreferences } from "@/lib/user-preferences-server";
import type { AppRole } from "@/lib/types";
import type { Prisma } from "@/generated/prisma/client";
import { parseIssueView, TIMELINE_VIEW_CAP } from "@/lib/issue-timeline";
import { hrefWithoutLegacyBoard } from "@/lib/issues-list-href";
import { IssuesListClient, IssuesLoadingFallback } from "@/features/issues/issues-list-client";

const PAGE_SIZE = 50;

type SearchParams = Promise<{
  scope?: string;
  status?: string;
  area?: string;
  q?: string;
  severity?: string;
  assignee?: string;
  due?: string;
  sort?: string;
  page?: string;
  all?: string;
  view?: string;
  month?: string;
  group?: string;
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
  if (sp.view === "board" || sp.group) {
    redirect(hrefWithoutLegacyBoard(sp));
  }

  const view = parseIssueView(sp.view);

  const hasFilterParams = Boolean(
    sp.scope ||
    sp.status ||
    sp.area ||
    sp.q ||
    sp.severity ||
    sp.assignee ||
    sp.due ||
    sp.sort ||
    sp.page ||
    sp.all,
  );
  if (!hasFilterParams) {
    const prefs = await getUserPreferences(user.id);
    if (preferencesHaveIssueDefaults(prefs)) {
      redirect(buildIssuesHrefFromPreferences(prefs));
    }
    const viewQuery = view !== "list" ? `&view=${view}` : "";
    const monthQuery = sp.month ? `&month=${sp.month}` : "";
    redirect(`/issues?scope=needs${viewQuery}${monthQuery}`);
  }

  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const timelineView = view !== "list";
  const take = timelineView ? TIMELINE_VIEW_CAP : PAGE_SIZE;
  const skip = timelineView ? 0 : (page - 1) * PAGE_SIZE;

  const listFilters = canonicalizeIssueListFilters({
    status: sp.status,
    area: sp.area,
    severity: sp.severity,
    assignee: sp.assignee,
    due: sp.due,
  });

  const where = buildIssueListWhere({
    role: user.role,
    userId: user.id,
    scope: sp.scope,
    status: listFilters.status,
    area: listFilters.area,
    q: sp.q,
    severity: listFilters.severity,
    assignee: listFilters.assignee,
    due: listFilters.due,
  });

  const hasListFilters = Boolean(
    sp.scope ||
    listFilters.status ||
    listFilters.area ||
    sp.q ||
    listFilters.severity ||
    listFilters.assignee ||
    listFilters.due,
  );

  const filterBase = {
    scope: sp.scope,
    status: listFilters.status,
    area: listFilters.area,
    q: sp.q,
    severity: listFilters.severity,
    assignee: listFilters.assignee,
    due: listFilters.due,
    sort: sp.sort,
    all: !hasListFilters ? "1" : undefined,
    view: view !== "list" ? view : undefined,
    month: sp.month,
  };

  const orderBy:
    | Prisma.IssueOrderByWithRelationInput
    | Prisma.IssueOrderByWithRelationInput[] =
    sp.sort === "due"
      ? [{ dueDate: { sort: "asc", nulls: "last" } }, { updatedAt: "desc" }]
      : { updatedAt: "desc" };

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
        startDate: true,
        dueDate: true,
        updatedAt: true,
        createdBy: { select: { name: true } },
        assignee: { select: { id: true, name: true } },
        _count: { select: { messages: true } },
      },
      orderBy,
      take,
      skip,
    }),
    prisma.issue.count({ where }),
    getActiveDevelopers(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasPrev = !timelineView && page > 1;
  const hasNext = !timelineView && page < totalPages;
  const truncated = timelineView && total > TIMELINE_VIEW_CAP;

  return (
    <IssuesListClient
      issues={issues.map((issue) => ({
        ...issue,
        updatedAt: issue.updatedAt.toISOString(),
        startDate: formatCalendarDateString(issue.startDate),
        dueDate: formatCalendarDateString(issue.dueDate),
      }))}
      total={total}
      page={page}
      totalPages={totalPages}
      hasPrev={hasPrev}
      hasNext={hasNext}
      filterBase={filterBase}
      sp={{
        scope: sp.scope,
        status: listFilters.status,
        area: listFilters.area,
        q: sp.q,
        severity: listFilters.severity,
        assignee: listFilters.assignee,
        due: listFilters.due,
        sort: sp.sort,
      }}
      userRole={user.role as AppRole}
      userId={user.id}
      developers={developers}
      view={view}
      month={sp.month}
      truncated={truncated}
    />
  );
}
