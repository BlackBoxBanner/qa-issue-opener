"use client";

import { Columns3, Layers, LayoutGrid, List } from "lucide-react";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { useT } from "@/i18n/locale-provider";
import { cn } from "@/lib/utils";
import type { BacklogViewMode } from "@/lib/backlog-views";

const VIEWS: Array<{
  id: BacklogViewMode;
  labelKey:
    | "backlog.viewTable"
    | "backlog.viewBoard"
    | "backlog.viewCards"
    | "backlog.viewLanes";
  Icon: typeof List;
}> = [
  { id: "table", labelKey: "backlog.viewTable", Icon: List },
  { id: "board", labelKey: "backlog.viewBoard", Icon: Columns3 },
  { id: "cards", labelKey: "backlog.viewCards", Icon: LayoutGrid },
  { id: "lanes", labelKey: "backlog.viewLanes", Icon: Layers },
];

export function BacklogViewSwitcher({
  activeView,
  buildHref,
  className,
}: {
  activeView: BacklogViewMode;
  buildHref: (view: BacklogViewMode) => string;
  className?: string;
}) {
  const t = useT();

  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] p-0.5",
        className,
      )}
      role="tablist"
      aria-label={t("backlog.viewLabel")}
    >
      {VIEWS.map(({ id, labelKey, Icon }) => {
        const active = activeView === id;
        return (
          <HoverPrefetchLink
            key={id}
            role="tab"
            aria-selected={active}
            href={buildHref(id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25",
              active
                ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t(labelKey)}</span>
          </HoverPrefetchLink>
        );
      })}
    </div>
  );
}
