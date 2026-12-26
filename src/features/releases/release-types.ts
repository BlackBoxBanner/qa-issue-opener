import type { ReleaseStatus } from "@/lib/release-rules";
import type { TaskStatus } from "@/lib/pull-task";
import type { AppIssueStatus } from "@/lib/types";

export type ReleaseProject = {
  id: string;
  key: string;
  name: string;
  status: string;
};

export type ReleaseListItem = {
  id: string;
  projectId: string;
  name: string;
  releaseDate: string | null;
  status: ReleaseStatus;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  taskCount: number;
};

export type ReleaseDefaults = {
  name: string;
  releaseDate: string | null;
};

export type ReleaseSprintRef = {
  id: string;
  name: string;
  state: string;
};

export type ReleaseAssignedTask = {
  id: string;
  code: string;
  title: string;
  backlogItemId: string;
  sprintId: string | null;
  projectId: string;
  ownerId: string | null;
  status: TaskStatus;
  completedAt: string | null;
  releaseId: string | null;
  owner: { id: string; name: string } | null;
  backlogItem: {
    id: string;
    kind: "PBI" | "BUG";
    code: string;
    title: string;
    status: AppIssueStatus;
    sprintId: string | null;
    sprintCompletedId: string | null;
    releaseId: string | null;
  };
  sprint: ReleaseSprintRef | null;
};

export type ReleaseAssignedItem = {
  id: string;
  projectId: string;
  kind: "PBI" | "BUG";
  code: string;
  title: string;
  status: AppIssueStatus;
  sprintId: string | null;
  sprintCompletedId: string | null;
  releaseId: string | null;
  sprint: { id: string; name: string } | null;
  sprintCompleted: { id: string; name: string } | null;
  taskStatuses: string[];
};

export type ReleaseCandidateItem = ReleaseAssignedItem & {
  hasDoneTask: boolean;
  doneTaskCount: number;
};

export type ReleaseDetail = Omit<ReleaseListItem, "itemCount" | "taskCount"> & {
  project: ReleaseProject;
};

export type ReleaseDetailPayload = {
  release: ReleaseDetail;
  tasks: ReleaseAssignedTask[];
  items: ReleaseAssignedItem[];
  candidates: {
    tasks: ReleaseAssignedTask[];
    items: ReleaseCandidateItem[];
  };
};
