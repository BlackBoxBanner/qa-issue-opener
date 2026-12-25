import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumbs({
  items,
}: {
  items: Array<{ href?: string; label: string }>;
}) {
  return (
    <nav aria-label="Breadcrumb" className="mb-1.5 text-[12px] text-[var(--muted)]">
      <ol className="flex min-w-0 flex-wrap items-center gap-1">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1">
              {index > 0 ? (
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-[var(--border-strong)]"
                  aria-hidden="true"
                />
              ) : null}
              {item.href && !last ? (
                <Link
                  href={item.href}
                  className="truncate transition-colors hover:text-[var(--ink)]"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  className="truncate font-medium text-[var(--ink)]"
                  aria-current={last ? "page" : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
