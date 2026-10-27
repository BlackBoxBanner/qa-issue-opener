"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { scopeLabel } from "@/i18n/labels";

export function ScopeBadge({ scope }: { scope: string }) {
  const t = useT();
  return (
    <Badge className="truncate bg-[var(--surface)] text-[var(--ink)] ring-1 ring-[var(--border)]">
      {scopeLabel(scope, t)}
    </Badge>
  );
}
