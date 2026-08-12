import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/status-badge";
import { ScopeBadge } from "@/components/scope-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import { formatDistanceToNow } from "date-fns";
import { ISSUE_SCOPES, isIssueScope } from "@/lib/types";
import {
  buildIssuesHrefFromPreferences,
  preferencesHaveIssueDefaults,
} from "@/lib/user-preferences";
import { getUserPreferences } from "@/lib/user-preferences-server";

const PAGE_SIZE = 50;

type SearchParams = Promise<{
  scope?: string;
  status?: string;
  area?: string;
  page?: string;
  all?: string;
}>;

function buildFilterHref(
  base: Record<string, string | undefined>,
  overrides: Record<string, string | undefined> = {},
) {
  const params = new URLSearchParams();
  const merged = { ...base, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/issues?${qs}` : "/issues";
}

export default function IssuesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageLoading label="Loading issues" />}>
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

  const ownershipFilters = [
    {
      href: "/issues?all=1",
      label: "All",
      active: !sp.scope && !sp.status && !sp.area,
    },
    {
      href: "/issues?scope=mine",
      label: "My issues",
      show: user.role === "QA" || user.role === "ADMIN",
      active: sp.scope === "mine",
    },
    {
      href: "/issues?scope=assigned",
      label: "Assigned to me",
      show: user.role === "DEVELOPER" || user.role === "ADMIN",
      active: sp.scope === "assigned",
    },
    { href: "/issues?status=OPEN", label: "Backlog", active: sp.status === "OPEN" },
    {
      href: "/issues?status=IN_PROGRESS",
      label: "In progress",
      active: sp.status === "IN_PROGRESS",
    },
    {
      href: "/issues?status=DEPLOY_PENDING",
      label: "Deploy pending",
      active: sp.status === "DEPLOY_PENDING",
    },
    {
      href: "/issues?status=READY_TO_SHIP",
      label: "Ready to ship",
      active: sp.status === "READY_TO_SHIP",
    },
    {
      href: "/issues?status=RESOLVED",
      label: "Resolved",
      active: sp.status === "RESOLVED",
    },
    {
      href: "/issues?status=CLOSED",
      label: "Cancel",
      active: sp.status === "CLOSED",
    },
    {
      href: "/issues?status=REOPENED",
      label: "Re-open",
      active: sp.status === "REOPENED",
    },
  ];

  const areaFilters = ISSUE_SCOPES.map((scope) => ({
    href: buildFilterHref(
      { scope: sp.scope, status: sp.status },
      { area: scope.value },
    ),
    label: scope.label,
    active: sp.area === scope.value,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[var(--ink)] sm:text-2xl">Issues</h1>
          <p className="text-sm text-[var(--muted)]">
            Filter by ownership, status, or product scope
          </p>
        </div>
        {user.role === "QA" && (
          <Link
            href="/issues/new"
            prefetch
            className="inline-flex h-10 w-full shrink-0 items-center justify-center rounded-md bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] sm:w-auto"
          >
            New issue
          </Link>
        )}
      </div>

      <div className="space-y-2">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
          {ownershipFilters
            .filter((f) => f.show !== false)
            .map((f) => (
              <Link
                key={f.href}
                href={f.href}
                prefetch
                className={`shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium ${
                  f.active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                {f.label}
              </Link>
            ))}
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
          {areaFilters.map((f) => (
            <Link
              key={f.href}
              href={f.href}
              prefetch
              className={`shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium ${
                f.active
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="hidden grid-cols-[minmax(0,1fr)_88px_110px_120px_96px] gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-[var(--row-px)] py-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)] md:grid">
          <span>Title</span>
          <span>Scope</span>
          <span>Status</span>
          <span>Assignee</span>
          <span>Updated</span>
        </div>
        {issues.length === 0 ? (
          <p className="px-[var(--row-px)] py-10 text-center text-sm text-[var(--muted)]">
            No issues match this filter.
          </p>
        ) : (
          issues.map((issue) => (
            <HoverPrefetchLink
              key={issue.id}
              href={`/issues/${issue.id}`}
              className="block border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--surface)]"
            >
              {/* Mobile card */}
              <div className="space-y-2.5 px-[var(--row-px)] py-3 md:hidden">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-[var(--ink)]">
                    {issue.title}
                  </p>
                  <div className="shrink-0">
                    <StatusBadge status={issue.status} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <ScopeBadge scope={issue.scope} />
                  <span className="rounded-md bg-[var(--hover)] px-2 py-0.5 text-xs text-[var(--muted)]">
                    {issue.assignee?.name ?? "Unassigned"}
                  </span>
                </div>
                <p className="text-xs text-[var(--muted)]">
                  {issue.createdBy.name}
                  <span className="mx-1.5 text-[var(--border-strong)]">·</span>
                  {issue._count.messages} messages
                  <span className="mx-1.5 text-[var(--border-strong)]">·</span>
                  {formatDistanceToNow(issue.updatedAt, { addSuffix: true })}
                </p>
              </div>

              {/* Desktop row */}
              <div className="hidden grid-cols-[minmax(0,1fr)_88px_110px_120px_96px] items-center gap-3 px-[var(--row-px)] py-[var(--row-py)] md:grid">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--ink)]">
                    {issue.title}
                  </p>
                  <p className="truncate text-xs text-[var(--muted)]">
                    by {issue.createdBy.name} · {issue._count.messages} messages
                  </p>
                </div>
                <ScopeBadge scope={issue.scope} />
                <StatusBadge status={issue.status} />
                <p className="truncate text-sm text-[var(--muted)]">
                  {issue.assignee?.name ?? "Unassigned"}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {formatDistanceToNow(issue.updatedAt, { addSuffix: true })}
                </p>
              </div>
            </HoverPrefetchLink>
          ))
        )}
      </div>

      {total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--muted)]">
          <p>
            Showing {(page - 1) * PAGE_SIZE + 1}–
            {Math.min(page * PAGE_SIZE, total)} of {total}
          </p>
          <div className="flex gap-2">
            {hasPrev ? (
              <Link
                href={buildFilterHref(filterBase, { page: String(page - 1) })}
                prefetch
                className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface)]"
              >
                Previous
              </Link>
            ) : (
              <span className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)] opacity-50">
                Previous
              </span>
            )}
            <span className="px-2 py-1.5 text-xs">
              Page {page} of {totalPages}
            </span>
            {hasNext ? (
              <Link
                href={buildFilterHref(filterBase, { page: String(page + 1) })}
                prefetch
                className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface)]"
              >
                Next
              </Link>
            ) : (
              <span className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)] opacity-50">
                Next
              </span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
