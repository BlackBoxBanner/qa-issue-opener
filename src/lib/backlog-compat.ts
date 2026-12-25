import { toWorkSeverity } from "@/lib/severity";

type IssueLike = {
  id: string;
  seq: number;
  code: string;
  title: string;
  description: string;
  reproductionSteps: string;
  expectedResult: string;
  actualResult: string;
  mediaUrls: string[];
  scope: "BACKEND" | "STOREFRONT" | "VENDOR" | "ADMIN" | "OTHER";
  severity: string | null;
  status:
    | "OPEN"
    | "IN_PROGRESS"
    | "DEPLOY_PENDING"
    | "READY_TO_SHIP"
    | "SENT_BACK_TO_QA"
    | "RESOLVED"
    | "CLOSED"
    | "REOPENED";
  createdById: string;
  assigneeId: string | null;
};

/** Fields to copy when shimming an Issue write onto a canonical BUG backlog item. */
export function backlogBugDataFromIssue(
  issue: IssueLike,
  projectId: string,
) {
  return {
    projectId,
    kind: "BUG" as const,
    code: issue.code,
    seq: issue.seq,
    title: issue.title,
    description: issue.description,
    rank: issue.seq,
    severity: toWorkSeverity(issue.severity),
    reproductionSteps: issue.reproductionSteps,
    expectedResult: issue.expectedResult,
    actualResult: issue.actualResult,
    mediaUrls: issue.mediaUrls,
    scope: issue.scope,
    status: issue.status,
    createdById: issue.createdById,
    assigneeId: issue.assigneeId,
    issueId: issue.id,
  };
}
