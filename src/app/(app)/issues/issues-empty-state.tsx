"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/i18n/locale-provider";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/types";

export function IssuesEmptyState({
  hasAnyListFilter,
  userRole,
}: {
  hasAnyListFilter: boolean;
  userRole: AppRole;
}) {
  const t = useT();

  return (
    <div className="space-y-3 px-4 py-12 text-center sm:px-5">
      <p className="text-[13px] text-[var(--muted)]">
        {hasAnyListFilter ? t("issues.empty") : t("issues.emptyFirst")}
      </p>
      <div className="flex flex-col items-center justify-center gap-2 sm:flex-row">
        {hasAnyListFilter ? (
          <Link
            href="/issues?all=1"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            {t("issues.clearFilters")}
          </Link>
        ) : null}
        {userRole === "QA" ? (
          <Link href="/issues/new" prefetch className={cn(buttonVariants())}>
            {t("issues.newIssue")}
          </Link>
        ) : null}
      </div>
    </div>
  );
}