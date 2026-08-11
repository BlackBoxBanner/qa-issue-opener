import { formatIssueStatusLabel } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  OPEN: "bg-sky-100 text-sky-800",
  IN_PROGRESS: "bg-amber-100 text-amber-900",
  DEPLOY_PENDING: "bg-orange-100 text-orange-900",
  READY_TO_SHIP: "bg-indigo-100 text-indigo-900",
  RESOLVED: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-slate-200 text-slate-700",
  REOPENED: "bg-rose-100 text-rose-800",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge className={cn(styles[status] ?? "bg-slate-100 text-slate-700")}>
      {formatIssueStatusLabel(status)}
    </Badge>
  );
}
