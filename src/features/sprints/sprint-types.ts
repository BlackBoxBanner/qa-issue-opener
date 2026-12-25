import type { TaskStatus } from "@/lib/pull-task";
import type { WorkSeverity } from "@/lib/severity";
import type { AppIssueStatus } from "@/lib/types";
import type { SprintState } from "@/lib/sprint-rules";

export type SprintProject = {
  id: string;
  key: string;
  name: string;
  status: string;
};

export type SprintListItem = {
  id: string;
  projectId: string;
  number: number;
  name: string;
  goal: string;
  startDate: string | null;
  endDate: string | null;
  state: SprintState;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
};

export type SprintCadence = {
  startNumber: number;
  startDate: string | null;
  endDate: string | null;
  horizonEndDate: string | null;
  repeatEveryDays: number;
};

export type SprintDefaults = {
  name: string;
  startNumber: number;
  startDate: string | null;
  endDate: string | null;
  horizonEndDate: string | null;
  repeatEveryDays: number;
};

export type SprintActiveTask = {
  id: string;
  code?: string;
  kind?: "DEV" | "QA";
  status: TaskStatus;
  ownerId: string;
  backlogItemId: string;
  owner: { id: string; name: string } | null;
};

export type SprintBacklogItem = {
  id: string;
  projectId: string;
  kind: "PBI" | "BUG";
  code: string;
  title: string;
  rank: number;
  status: AppIssueStatus;
  storyPoints: number | null;
  severity: WorkSeverity | null;
  sprintId: string | null;
  sprintCompletedId: string | null;
  activeTask?: SprintActiveTask | null;
  activeTasks?: SprintActiveTask[];
  taskStatuses?: string[];
};

export type SprintPlannedRef = {
  id: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  state: SprintState;
};

export type SprintDetail = Omit<SprintListItem, "itemCount"> & {
  project: SprintProject;
};

export type SprintDetailPayload = {
  sprint: SprintDetail;
  items: SprintBacklogItem[];
  candidates: SprintBacklogItem[];
  plannedSprints: SprintPlannedRef[];
};
