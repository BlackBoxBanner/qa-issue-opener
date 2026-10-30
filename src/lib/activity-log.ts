import { prisma } from "@/lib/db";

export const ACTIVITY_RETENTION_DAYS = 30;

export const ACTIVITY_ACTIONS = [
  "login",
  "issue.create",
  "issue.update",
  "issue.status",
  "issue.delete",
  "issue.message",
  "test_case.create",
  "test_case.update",
  "test_case.delete",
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

export function activityRetentionCutoff(now = new Date()): Date {
  return new Date(
    now.getTime() - ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );
}

/** Deletes rows older than the retention window. Best-effort; never throws. */
export async function pruneExpiredActivity(): Promise<void> {
  try {
    await prisma.activityLog.deleteMany({
      where: { createdAt: { lt: activityRetentionCutoff() } },
    });
  } catch (err) {
    console.error("[activity-log] prune", err);
  }
}

/** Best-effort write; never throws to the caller. */
export async function recordActivity(
  input: RecordActivityInput,
): Promise<void> {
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
