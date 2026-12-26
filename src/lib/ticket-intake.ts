import { z } from "zod";
import type { WorkSeverity } from "./severity";

export const TICKET_AFFECTED_AUDIENCE_VALUES = [
  "SYSTEM_ADMIN",
  "STORE_STAFF",
  "STORE_OWNER",
  "OTHER",
] as const;

export const TICKET_AFFECTED_REACH_VALUES = [
  "ONE_PERSON_OR_STORE",
  "SMALL_GROUP",
  "LARGE_GROUP",
  "WIDE_OR_SYSTEM",
] as const;

export const TICKET_AFFECTED_EMOTION_VALUES = [
  "CALM",
  "MILD_UPSET",
  "ANGRY",
  "CRITICAL",
] as const;

export type TicketAffectedAudience =
  (typeof TICKET_AFFECTED_AUDIENCE_VALUES)[number];
export type TicketAffectedReach = (typeof TICKET_AFFECTED_REACH_VALUES)[number];
export type TicketAffectedEmotion =
  (typeof TICKET_AFFECTED_EMOTION_VALUES)[number];

export const ticketAffectedAudienceSchema = z.enum(
  TICKET_AFFECTED_AUDIENCE_VALUES,
);
export const ticketAffectedReachSchema = z.enum(TICKET_AFFECTED_REACH_VALUES);
export const ticketAffectedEmotionSchema = z.enum(
  TICKET_AFFECTED_EMOTION_VALUES,
);

export function ticketIntakeMediaUrls(ticket: {
  screenshotUrls: string[];
  wireframeUrls: string[];
  videoUrls: string[];
}): string[] {
  return [
    ...ticket.screenshotUrls,
    ...ticket.wireframeUrls,
    ...ticket.videoUrls,
  ].filter((url) => url.trim().length > 0);
}

export function refineTicketAudienceOther(
  data: {
    affectedAudience?: TicketAffectedAudience;
    affectedAudienceOther?: string;
  },
  ctx: z.RefinementCtx,
) {
  const audience = data.affectedAudience;
  const other = data.affectedAudienceOther?.trim() ?? "";
  if (audience === "OTHER" && other.length < 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Describe who is affected when choosing Other",
      path: ["affectedAudienceOther"],
    });
  }
}

const REACH_SCORE: Record<TicketAffectedReach, number> = {
  ONE_PERSON_OR_STORE: 0,
  SMALL_GROUP: 1,
  LARGE_GROUP: 2,
  WIDE_OR_SYSTEM: 3,
};

const EMOTION_SCORE: Record<TicketAffectedEmotion, number> = {
  CALM: 0,
  MILD_UPSET: 1,
  ANGRY: 2,
  CRITICAL: 3,
};

/** Suggest an editable default WorkSeverity from impact intake signals. */
export function suggestSeverityFromIntake(intake: {
  affectedAudience?: TicketAffectedAudience | "" | null;
  affectedReach?: TicketAffectedReach | "" | null;
  affectedEmotion?: TicketAffectedEmotion | "" | null;
}): WorkSeverity | "" {
  const reach = intake.affectedReach || "";
  const emotion = intake.affectedEmotion || "";
  if (!reach && !emotion) return "";

  if (emotion === "CRITICAL") return "BLOCKER";
  const score =
    (reach ? REACH_SCORE[reach] : 0) +
    (emotion ? EMOTION_SCORE[emotion] : 0) +
    (intake.affectedAudience === "SYSTEM_ADMIN" ? 1 : 0);

  if (score >= 5) return "BLOCKER";
  if (score >= 4) return "HIGH";
  if (score >= 2) return "MEDIUM";
  return "LOW";
}