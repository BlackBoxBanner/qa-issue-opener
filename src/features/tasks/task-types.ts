import type { WorkSeverity } from "@/lib/severity";
import type { SprintState } from "@/lib/sprint-rules";
import type { TaskStatus } from "@/lib/pull-task";
import type { AppIssueScope } from "@/lib/types";
import type {
  TicketAffectedAudience,
  TicketAffectedEmotion,
  TicketAffectedReach,
} from "@/lib/ticket-intake";

export type BoardProject = {
  id: string;
  key: string;
  name: string;
  status: string;
};

export type BoardSprintRef = {
  id: string;
  name: string;
  state: SprintState;
  startDate: string | null;
  endDate: string | null;
};

export type TaskReleaseRef = {
  id: string;
  name: string;
  releaseDate: string | null;
  status: string;
};

export type BoardUnpulledItem = {
  id: string;
  projectId: string;
  kind: "PBI" | "BUG";
  code: string;
  title: string;
  rank: number;
  severity: WorkSeverity | null;
  storyPoints: number | null;
  sprintId: string | null;
};

export type BoardTask = {
  id: string;
  code: string;
  kind: "DEV" | "QA";
  title: string;
  backlogItemId: string;
  sprintId: string;
  projectId: string;
  ownerId: string;
  description: string;
  relatedLinks: string[];
  status: TaskStatus;
  startDate: string | null;
  endDate: string | null;
  completedAt: string | null;
  owner: { id: string; name: string; username: string; role: string };
  backlogItem: {
    id: string;
    kind: "PBI" | "BUG";
    code: string;
    title: string;
    severity: WorkSeverity | null;
    storyPoints: number | null;
  };
};

export type BoardPayload = {
  project: BoardProject;
  sprint: BoardSprintRef | null;
  sprints: BoardSprintRef[];
  tasks: BoardTask[];
  unpulled: BoardUnpulledItem[];
  owners?: Array<{ id: string; name: string }>;
};

export type TaskLinkedTestCase = {
  id: string;
  code: string;
  title: string;
  suite: string;
  status: string;
  taskId: string | null;
  backlogItemId: string | null;
  issueId: string | null;
};

export type TaskBacklogContext = BoardTask["backlogItem"] & {
  description?: string;
  userStory?: string;
  functionalRequirements?: string;
  reproductionSteps?: string;
  expectedResult?: string;
  actualResult?: string;
  findings?: string;
  mediaUrls?: string[];
  scope?: AppIssueScope | null;
  severity?: import("@/lib/severity").WorkSeverity | null;
};

export type TaskSourceTicket = {
  id: string;
  title: string;
  description: string;
  analysisNotes: string;
  requestById: string;
  recordById: string;
  affectedAudience: TicketAffectedAudience;
  affectedAudienceOther: string;
  affectedReach: TicketAffectedReach;
  affectedEmotion: TicketAffectedEmotion;
  screenshotUrls: string[];
  wireframeUrls: string[];
  videoUrls: string[];
  issueNotes: string;
  requestBy: { id: string; name: string; username: string; role: string };
  recordBy: { id: string; name: string; username: string; role: string };
};

export type TaskDetail = BoardTask & {
  startDate: string | null;
  endDate: string | null;
  completedAt: string | null;
  createdAt: string;
  effortMinutes: number | null;
  developerEffortHours: number | null;
  qaEffortHours: number | null;
  description: string;
  title: string;
  relatedLinks: string[];
  sprint: BoardSprintRef;
  project: BoardProject;
  release: TaskReleaseRef | null;
  testCases: TaskLinkedTestCase[];
  backlogItem: TaskBacklogContext;
  sourceTicket: TaskSourceTicket | null;
  latestQaFailNote: string | null;
};
