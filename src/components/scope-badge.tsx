"use client";

import { StatusPill } from "@/components/ui/status-pill";
import { useT } from "@/i18n/locale-provider";
import { scopeLabel } from "@/i18n/labels";

export function ScopeBadge({ scope }: { scope: string }) {
  const t = useT();
  return <StatusPill label={scopeLabel(scope, t)} neutral />;
}
