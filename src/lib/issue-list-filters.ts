import { DUE_BUCKET_IDS, type DueBucketId } from "@/lib/due-buckets";
import {
  ISSUE_SCOPE_VALUES,
  ISSUE_SEVERITY_VALUES,
  ISSUE_STATUS_VALUES,
  isIssueScope,
  isIssueSeverity,
  type AppIssueScope,
  type AppIssueSeverity,
  type AppIssueStatus,
} from "@/lib/types";

export const ASSIGNEE_UNASSIGNED = "unassigned";
export const SEVERITY_UNSET = "unset";

export type IssueListFilterField =
  | "status"
  | "area"
  | "severity"
  | "assignee"
  | "due";

export function parseSearchParamTokens(
  value: string | string[] | undefined,
): string[] {
  if (value == null || value === "") return [];
  const raw = Array.isArray(value) ? value.join(",") : value;
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function dedupeTokens(tokens: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of tokens) {
    if (seen.has(token)) continue;
    seen.add(token);
    out.push(token);
  }
  return out;
}

export function joinFilterTokens(tokens: string[]): string | undefined {
  if (tokens.length === 0) return undefined;
  return tokens.join(",");
}

export function canonicalizeSearchParam(
  value: string | string[] | undefined,
  valid: (token: string) => boolean,
): string | undefined {
  const tokens = dedupeTokens(parseSearchParamTokens(value)).filter(valid);
  return joinFilterTokens(tokens);
}

function isIssueStatusToken(token: string): token is AppIssueStatus {
  return (ISSUE_STATUS_VALUES as readonly string[]).includes(token);
}

function isDueBucketToken(token: string): token is DueBucketId {
  return (DUE_BUCKET_IDS as readonly string[]).includes(token);
}

export function parseStatusFilterParam(
  value: string | string[] | undefined,
): AppIssueStatus[] {
  return dedupeTokens(parseSearchParamTokens(value)).filter(isIssueStatusToken);
}

export function parseAreaFilterParam(
  value: string | string[] | undefined,
): AppIssueScope[] {
  return dedupeTokens(parseSearchParamTokens(value)).filter(isIssueScope);
}

export function parseSeverityFilterParam(
  value: string | string[] | undefined,
): Array<AppIssueSeverity | typeof SEVERITY_UNSET> {
  return dedupeTokens(parseSearchParamTokens(value)).filter(
    (token): token is AppIssueSeverity | typeof SEVERITY_UNSET =>
      token === SEVERITY_UNSET || isIssueSeverity(token),
  );
}

export function parseAssigneeFilterParam(
  value: string | string[] | undefined,
): string[] {
  return dedupeTokens(parseSearchParamTokens(value)).filter(
    (token) => token === ASSIGNEE_UNASSIGNED || token.length > 0,
  );
}

export function parseDueFilterParam(
  value: string | string[] | undefined,
): DueBucketId[] {
  return dedupeTokens(parseSearchParamTokens(value)).filter(isDueBucketToken);
}

export function canonicalizeIssueListFilters(sp: {
  status?: string | string[];
  area?: string | string[];
  severity?: string | string[];
  assignee?: string | string[];
  due?: string | string[];
}) {
  return {
    status: canonicalizeSearchParam(sp.status, isIssueStatusToken),
    area: canonicalizeSearchParam(sp.area, isIssueScope),
    severity: canonicalizeSearchParam(
      sp.severity,
      (token) => token === SEVERITY_UNSET || isIssueSeverity(token),
    ),
    assignee: canonicalizeSearchParam(
      sp.assignee,
      (token) => token === ASSIGNEE_UNASSIGNED || token.length > 0,
    ),
    due: canonicalizeSearchParam(sp.due, isDueBucketToken),
  };
}

export function toggleFilterToken(
  current: string | undefined,
  token: string,
  checked: boolean,
): string | undefined {
  const tokens = parseSearchParamTokens(current);
  const next = checked
    ? dedupeTokens([...tokens, token])
    : tokens.filter((t) => t !== token);
  return joinFilterTokens(next);
}

export function removeFilterToken(
  current: string | undefined,
  token: string,
): string | undefined {
  return joinFilterTokens(
    parseSearchParamTokens(current).filter((t) => t !== token),
  );
}

/** Stable ordering for option lists in the UI. */
export function orderedIssueScopeValues(): readonly AppIssueScope[] {
  return ISSUE_SCOPE_VALUES;
}

export function orderedIssueSeverityOptions(): Array<
  AppIssueSeverity | typeof SEVERITY_UNSET
> {
  return [SEVERITY_UNSET, ...ISSUE_SEVERITY_VALUES];
}