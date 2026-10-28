import { prisma } from "@/lib/db";

export const ACTIVITY_ACTIONS = [
  "login",
  "issue.create",
  "issue.update",
  "issue.status",
  "issue.delete",
  "issue.message",
  "feature_request.create",
  "feature_request.status",
  "user.create",
  "user.update",
  "user.delete",
  "password.change",
  "api_key.create",
  "api_key.revoke",
  "settings.update",
  "workspace.wipe",
] as const;

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export type RecordActivityInput = {
  actorId: string;
  action: ActivityAction;
  summary: string;
  targetType?: string | null;
  targetId?: string | null;
};

/** Best-effort write; never throws to the caller. */
export async function recordActivity(input: RecordActivityInput): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        summary: input.summary.slice(0, 500),
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
      },
    });
  } catch (err) {
    console.error("[activity-log]", err);
  }
}
