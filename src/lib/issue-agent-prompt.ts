import {
  formatIssueStatusLabel,
  formatScopeLabel,
  formatSeverityLabel,
} from "@/lib/types";

export type IssueAgentPromptInput = {
  id: string;
  code: string;
  title: string;
  description: string;
  expectedResult: string;
  actualResult: string;
  reproductionSteps: string;
  mediaUrls: string[];
  scope: string;
  severity: string | null;
  status: string;
};

const MISSING = "(not provided)";

function block(value: string) {
  const text = value.trim();
  return text.length > 0 ? text : MISSING;
}

function mediaList(urls: string[]) {
  const items = urls.map((url) => url.trim()).filter(Boolean);
  if (items.length === 0) return MISSING;
  return items.map((url) => `- ${url}`).join("\n");
}

/**
 * Builds a paste-ready prompt for an AI coding agent.
 * Instructions are English; QA evidence is copied verbatim (Thai or mixed).
 */
export function buildIssueAgentPrompt(issue: IssueAgentPromptInput) {
  const severity = issue.severity
    ? `${formatSeverityLabel(issue.severity)} (\`${issue.severity}\`)`
    : "not triaged";

  return `You are a coding agent working in this repository.

## Goal
Investigate and fix this production bug. Make the smallest change that causes the expected result to happen when following the reproduction steps. Do not refactor unrelated code. Do not invent product requirements beyond this report.

## Issue
- ID: \`${issue.code}\`
- Title: ${block(issue.title)}
- Area: ${formatScopeLabel(issue.scope)} (\`${issue.scope}\`)
- Severity: ${severity}
- Status: ${formatIssueStatusLabel(issue.status)} (\`${issue.status}\`)

## QA report (source of truth)
Keep the original wording and language. Do not translate unless you need English keywords to search the codebase.

### Description
${block(issue.description)}

### Expected result
This is the definition of done.

${block(issue.expectedResult)}

### Actual result
This is the current broken behavior.

${block(issue.actualResult)}

### How to reproduce
Follow these steps to verify before and after the fix.

${block(issue.reproductionSteps)}

### Evidence
${mediaList(issue.mediaUrls)}

## Working rules
1. Search the codebase for the feature in the title, description, and reproduction steps. Start in the area implied by scope.
2. Identify the root cause. Use evidence URLs as extra context; continue if they are inaccessible.
3. Implement the fix so that after the reproduction steps, the product matches Expected result and no longer matches Actual result.
4. If expected / actual / steps conflict, prefer reproduction steps plus actual result, then note the conflict.
5. If a field is ${MISSING}, infer only from the other fields. Do not block on missing media.
6. Keep the change scoped. Do not change unrelated flows, promotions, checkout paths, or copy.
7. After the fix, summarize: root cause, files changed, and how a QA tester should re-verify.

## Done when
- Following "How to reproduce" yields the Expected result.
- Unrelated behavior is unchanged.
`;
}
