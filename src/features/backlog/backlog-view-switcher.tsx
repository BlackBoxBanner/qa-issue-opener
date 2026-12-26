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
        "flex items-center gap-1 overflow-x-auto",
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
              "inline-flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25",
              active
                ? "border-[var(--primary)] text-[var(--ink)]"
                : "border-transparent text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]",
            )}
          >
            <Icon
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                active ? "text-[var(--primary)]" : "text-[var(--muted)]",
              )}
              aria-hidden="true"
            />
            <span>{t(labelKey)}</span>
          </HoverPrefetchLink>
        );
      })}
    </div>
  );
}
