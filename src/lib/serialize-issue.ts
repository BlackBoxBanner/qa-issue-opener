import { formatCalendarDateString } from "@/lib/bangkok-calendar";

type DateLike = Date | string;

function toIso(value: DateLike | null | undefined): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  return value;
}

type IssueUser = {
  id: string;
  name: string;
  username: string;
  role: string;
};

type StatusHistoryRow = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: DateLike;
  changedBy: { id: string; name: string };
};

type MessageRow = {
  id: string;
  body: string;
  createdAt: DateLike;
  author: { id: string; name: string; role: string };
};

export type SerializableIssue = {
  id: string;
  seq: number;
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
  acknowledgedAt: string | null;
  createdById: string;
  assigneeId: string | null;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: IssueUser;
  assignee: IssueUser | null;
  testCases: Array<{
    id: string;
    code: string;
    title: string;
    status: string;
  }>;
  statusHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    createdAt: string;
    changedBy: { id: string; name: string };
  }>;
  messages: Array<{
    id: string;
    body: string;
    createdAt: string;
    author: { id: string; name: string; role: string };
  }>;
  hasMoreMessages: boolean;
};

/** Explicit serialization — avoids JSON.parse(JSON.stringify()) cost. */
export function serializeIssueDetail(
  issue: {
    id: string;
    seq: number;
    code: string;
    title: string;
    description: string;
    expectedResult?: string | null;
    actualResult?: string | null;
    reproductionSteps?: string | null;
    mediaUrls: string[];
    scope: string;
    severity?: string | null;
    status: string;
    acknowledgedAt: DateLike | null;
    createdById: string;
    assigneeId: string | null;
    startDate?: DateLike | null;
    dueDate?: DateLike | null;
    createdAt: DateLike;
    updatedAt: DateLike;
    createdBy: IssueUser;
    assignee: IssueUser | null;
    testCases?: Array<{
      id: string;
      code: string;
      title: string;
      status: string;
    }>;
    statusHistory: StatusHistoryRow[];
    messages: MessageRow[];
  },
  hasMoreMessages = false,
): SerializableIssue {
  return {
    id: issue.id,
    seq: issue.seq,
    code: issue.code,
    title: issue.title,
    description: issue.description,
    expectedResult: issue.expectedResult ?? "",
    actualResult: issue.actualResult ?? "",
    reproductionSteps: issue.reproductionSteps ?? "",
    mediaUrls: issue.mediaUrls,
    scope: issue.scope,
    severity: issue.severity ?? null,
    status: issue.status,
    acknowledgedAt: toIso(issue.acknowledgedAt),
    createdById: issue.createdById,
    assigneeId: issue.assigneeId,
    startDate: formatCalendarDateString(
      issue.startDate instanceof Date
        ? issue.startDate
        : issue.startDate
          ? new Date(issue.startDate)
          : null,
    ),
    dueDate: formatCalendarDateString(
      issue.dueDate instanceof Date
        ? issue.dueDate
        : issue.dueDate
          ? new Date(issue.dueDate)
          : null,
    ),
    createdAt: toIso(issue.createdAt)!,
    updatedAt: toIso(issue.updatedAt)!,
    createdBy: issue.createdBy,
    assignee: issue.assignee,
    testCases: issue.testCases ?? [],
    statusHistory: issue.statusHistory.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      createdAt: toIso(h.createdAt)!,
      changedBy: h.changedBy,
    })),
    messages: issue.messages.map((m) => ({
      id: m.id,
      body: m.body,
      createdAt: toIso(m.createdAt)!,
      author: m.author,
    })),
    hasMoreMessages,
  };
}
