"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { scopeLabel } from "@/i18n/labels";
import { type AppIssueScope } from "@/lib/types";
import { cn } from "@/lib/utils";

const styles: Record<AppIssueScope, string> = {
  BACKEND: "bg-violet-500/15 text-violet-800 dark:text-violet-300",
  STOREFRONT: "bg-cyan-500/15 text-cyan-800 dark:text-cyan-300",
  VENDOR: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  ADMIN: "bg-orange-500/15 text-orange-900 dark:text-orange-300",
  OTHER: "bg-[var(--hover)] text-[var(--muted)]",
};

export function ScopeBadge({ scope }: { scope: string }) {
  const t = useT();
  const key = (scope as AppIssueScope) in styles ? (scope as AppIssueScope) : "OTHER";
  return (
    <Badge className={cn(styles[key])}>{scopeLabel(scope, t)}</Badge>
  );
}
