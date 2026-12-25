import { z } from "zod";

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