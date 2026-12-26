import type { WorkSeverity } from "@/lib/severity";
import type { AppIssueScope, AppIssueStatus, AppRole } from "@/lib/types";

export type BacklogKind = "PBI" | "BUG";
export type EpicStatus = "OPEN" | "CLOSED";

export type BacklogPerson = {
  id: string;
  name: string;
  username: string;
  role: AppRole;
};

export type BacklogEpicRef = {
  id: string;
  title: string;
  status: EpicStatus;
};

export type BacklogListItem = {
  id: string;
  projectId: string;
  kind: BacklogKind;
  code: string;
  title: string;
  rank: number;
  severity: WorkSeverity | null;
  storyPoints: number | null;
  status: AppIssueStatus;
  sprintId: string | null;
  sprintCompletedId: string | null;
  epicId: string | null;
  taskStatuses: string[];
  taskCount?: number;
  sprint: { id: string; name: string; number: number; state: string } | null;
  release?: {
    id: string;
    name: string;
    releaseDate: string;
    status: string;
  } | null;
  sprintCompleted?: {
    id: string;
    name: string;
    number: number;
    state: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  createdBy: BacklogPerson;
  assignee: BacklogPerson | null;
  project: { id: string; key: string; name: string; status: string };
  epic: BacklogEpicRef | null;
  ticket: { id: string; title: string; status: string } | null;
};

export type BacklogActivity = {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
  actor: BacklogPerson;
};

export type BacklogTaskRow = {
  id: string;
  code: string;
  kind: "DEV" | "QA" | "PM";
  title: string;
  description: string;
  relatedLinks: string[];
  status: string;
  startDate: string | null;
  endDate: string | null;
  completedAt: string | null;
  effortMinutes: number | null;
  createdAt: string;
  owner: BacklogPerson | null;
  sourceTask?: { id: string; code: string; kind: string } | null;
  followUpTasks?: Array<{ id: string; code: string; kind: string; status: string }>;
  sprint: { id: string; name: string; number: number; state: string } | null;
};

export type BacklogDetail = BacklogListItem & {
  description: string;
  functionalRequirements: string;
  userStory: string;
  acceptanceCriteria: string;
  nonFunctionalRequirements: string;
  outOfScope: string;
  effortEstimate: number | null;
  effortEstimateHours: number | null;
  reportingEffortHours?: number | null;
  reproductionSteps: string;
  expectedResult: string;
  actualResult: string;
  mediaUrls: string[];
  scope: AppIssueScope | null;
  findings: string;
  issueId: string | null;
  tasks: BacklogTaskRow[];
  activity: BacklogActivity[];
};

export type BacklogProject = {
  id: string;
  key: string;
  name: string;
  status: string;
};
