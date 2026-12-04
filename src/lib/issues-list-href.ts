import type { IssueViewMode } from "@/lib/issue-timeline";

export type IssuesFilterBase = {
  scope?: string;
  status?: string;
  area?: string;
  q?: string;
  severity?: string;
  assignee?: string;
  due?: string;
  sort?: string;
  all?: string;
  view?: IssueViewMode | "list";
  month?: string;
};

export function buildIssuesHref(
  base: IssuesFilterBase,
  overrides: Record<string, string | undefined> = {},
): string {
  const params = new URLSearchParams();
  const merged = { ...base, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (!value) continue;
    if (key === "view" && value === "list") continue;
    params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/issues?${qs}` : "/issues";
}

export function hrefWithoutLegacyBoard(
  sp: Omit<IssuesFilterBase, "view"> & { view?: string; group?: string },
): string {
  const params = new URLSearchParams();
  const keys = [
    "scope",
    "status",
    "area",
    "q",
    "severity",
    "assignee",
    "due",
    "sort",
    "all",
    "view",
    "month",
  ] as const;
  for (const key of keys) {
    const value = sp[key];
    if (value && value !== "board") params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/issues?${qs}` : "/issues?scope=needs";
}
