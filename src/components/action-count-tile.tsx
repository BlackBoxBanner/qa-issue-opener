import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function ActionCountTile({
  label,
  value,
  hint,
  href,
  featured = false,
  quiet = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
  featured?: boolean;
  quiet?: boolean;
}) {
  const body = (
    <Card
      className={cn(
        "h-full transition-colors duration-150 ease-out hover:border-[var(--border-strong)] hover:bg-[var(--hover)]",
        featured &&
          "border-[var(--border-strong)] bg-[var(--selected)] shadow-sm",
        quiet && "bg-[var(--surface)] shadow-none",
      )}
    >
      <CardHeader className="gap-1 p-3 pb-3 sm:p-4">
        <CardDescription className="text-xs">{label}</CardDescription>
        <CardTitle
          className={cn(
            "tabular-nums",
            quiet ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl",
          )}
        >
          {value}
        </CardTitle>
        {hint ? (
          <p className="text-xs text-[var(--muted)]">{hint}</p>
        ) : null}
      </CardHeader>
    </Card>
  );
  if (!href) return body;
  return (
    <HoverPrefetchLink href={href} className="block h-full min-w-0">
      {body}
    </HoverPrefetchLink>
  );
}
