"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { StatusBadge } from "@/components/status-badge";
import { ScopeBadge } from "@/components/scope-badge";
import { SeverityBadge } from "@/components/severity-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { useLocale, useT } from "@/i18n/locale-provider";
import { mapApiError, featureRequestStatusLabel } from "@/i18n/labels";
import type { FeatureRequestAction } from "@/lib/permissions";
import { canCreateIssue } from "@/lib/permissions";
import type { AppRole } from "@/lib/types";
import { cn } from "@/lib/utils";

type LinkedIssue = {
  id: string;
  title: string;
  status: string;
  scope: string;
  severity: string | null;
  updatedAt: string;
  createdBy: { name: string };
  assignee: { name: string } | null;
};

type Detail = {
  id: string;
  title: string;
  description: string;
  status: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  unfinishedIssueCount: number;
  actions: FeatureRequestAction[];
  createdBy: { id: string; name: string; username: string; role: string };
  issues: LinkedIssue[];
};

const ACTION_LABEL_KEYS: Record<FeatureRequestAction, string> = {
  start: "featureRequests.actionStart",
  complete: "featureRequests.actionComplete",
  fail: "featureRequests.actionFail",
  cancel: "featureRequests.actionCancel",
};

export function FeatureRequestDetailClient({
  featureRequest: initial,
  userRole,
}: {
  featureRequest: Detail;
  userRole: AppRole;
}) {
  const t = useT();
  const router = useRouter();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const [fr] = useState(initial);
  const [loading, setLoading] = useState<FeatureRequestAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const showOpenBug = canCreateIssue(userRole) && fr.status !== "CANCELLED";

  async function runAction(action: FeatureRequestAction) {
    setLoading(action);
    setError(null);
    const res = await fetch(`/api/feature-requests/${fr.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setLoading(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(
        mapApiError(
          typeof data.error === "string" ? data.error : "Update failed",
          t,
        ),
      );
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/feature-requests"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "gap-1 text-[var(--muted)]",
          )}
        >
          <ArrowLeft className="h-4 w-4" />
          {t("featureRequests.breadcrumb")}
        </Link>
      </div>

      <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
              {fr.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={fr.status} kind="featureRequest" />
              <span className="text-xs text-[var(--muted)]">
                {t("featureRequests.byAuthor", { name: fr.createdBy.name })}
                {" · "}
                {formatDistanceToNow(new Date(fr.updatedAt), {
                  addSuffix: true,
                  locale: dateLocale,
                })}
              </span>
            </div>
          </div>
          {showOpenBug ? (
            <Link
              href={`/issues/new?featureRequestId=${fr.id}`}
              className={cn(buttonVariants(), "shrink-0")}
            >
              {t("featureRequests.openBug")}
            </Link>
          ) : null}
        </div>

        <div className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
          {fr.description}
        </div>

        {fr.actions.length > 0 ? (
          <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
            {fr.actions.map((action) => (
              <Button
                key={action}
                type="button"
                variant={action === "cancel" ? "outline" : "default"}
                size="sm"
                disabled={loading !== null}
                onClick={() => void runAction(action)}
              >
                {loading === action
                  ? t("common.updating")
                  : t(ACTION_LABEL_KEYS[action])}
              </Button>
            ))}
          </div>
        ) : null}

        {error ? (
          <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
        ) : null}
      </div>

      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t("featureRequests.linkedIssuesTitle")}
          </h2>
          <p className="text-xs text-[var(--muted)]">
            {t("featureRequests.linkedIssuesHint", {
              unfinished: String(fr.unfinishedIssueCount),
              status: featureRequestStatusLabel(fr.status, t),
            })}
          </p>
        </div>

        {fr.issues.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--muted)]">
            {t("featureRequests.noLinkedIssues")}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
            {fr.issues.map((issue) => (
              <li key={issue.id}>
                <HoverPrefetchLink
                  href={`/issues/${issue.id}`}
                  className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-[var(--surface)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">
                      {issue.title}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {issue.createdBy.name}
                      {issue.assignee ? ` → ${issue.assignee.name}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ScopeBadge scope={issue.scope} />
                    {issue.severity ? (
                      <SeverityBadge severity={issue.severity} />
                    ) : null}
                    <StatusBadge status={issue.status} />
                  </div>
                </HoverPrefetchLink>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
