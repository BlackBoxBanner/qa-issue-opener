import { formatScopeLabel, type AppIssueScope } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const styles: Record<AppIssueScope, string> = {
  BACKEND: "bg-[oklch(0.94_0.03_270)] text-[oklch(0.38_0.1_270)]",
  STOREFRONT: "bg-[oklch(0.94_0.04_195)] text-[oklch(0.38_0.09_195)]",
  VENDOR: "bg-[oklch(0.94_0.04_145)] text-[oklch(0.38_0.09_145)]",
  ADMIN: "bg-[oklch(0.94_0.03_40)] text-[oklch(0.4_0.08_40)]",
  OTHER: "bg-[oklch(0.94_0.02_85)] text-[oklch(0.4_0.07_75)]",
};

export function ScopeBadge({ scope }: { scope: string }) {
  const key = (scope as AppIssueScope) in styles ? (scope as AppIssueScope) : "OTHER";
  return (
    <Badge className={cn(styles[key])}>{formatScopeLabel(scope)}</Badge>
  );
}
