import type {
  TicketAffectedAudience,
  TicketAffectedEmotion,
  TicketAffectedReach,
} from "@/lib/ticket-intake";
import type { TicketStatus, TicketType } from "@/lib/ticket-workflow";
import type { AppRole } from "@/lib/types";
import type { WorkSeverity } from "@/lib/severity";

export type TicketPerson = {
  id: string;
  name: string;
  username: string;
  role: AppRole;
};

export type TicketListItem = {
  id: string;
  title: string;
  status: TicketStatus;
  openedById: string;
  createdAt: string;
  updatedAt: string;
  openedBy: TicketPerson;
  project: { id: string; key: string; name: string; status: string };
  backlogItem: { id: string; code: string; kind: string; title: string } | null;
};

export type TicketDetail = TicketListItem & {
  description: string;
  requestById: string;
  recordById: string;
  requestBy: TicketPerson;
  recordBy: TicketPerson;
  affectedAudience: TicketAffectedAudience;
  affectedAudienceOther: string;
  affectedReach: TicketAffectedReach;
  affectedEmotion: TicketAffectedEmotion;
  screenshotUrls: string[];
  wireframeUrls: string[];
  videoUrls: string[];
  issueNotes: string;
  acknowledgingById: string | null;
  acknowledgingStartedAt: string | null;
  acknowledgedById: string | null;
  acknowledgedAt: string | null;
  acknowledgementEffort: number | null;
  acknowledgementEffortHours: number | null;
  analysisNotes: string;
  infoRequestNote: string;
  ticketType: TicketType | null;
  severity: WorkSeverity | null;
  backlogItemId: string | null;
  acknowledgingBy: TicketPerson | null;
  acknowledgedBy: TicketPerson | null;
};
