import { prisma } from "@/lib/db";
import type { NotificationType } from "@/generated/prisma/enums";
import type { AppRole } from "@/lib/types";

type NotifyInput = {
  userId: string;
  issueId?: string;
  type: NotificationType;
  title: string;
  body: string;
};

export async function createNotification(input: NotifyInput) {
  return prisma.notification.create({ data: input });
}

export async function notifyUsers(
  userIds: string[],
  payload: Omit<NotifyInput, "userId">,
) {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return;
  await prisma.notification.createMany({
    data: unique.map((userId) => ({ ...payload, userId })),
  });
}

export async function notifyRole(
  role: AppRole,
  payload: Omit<NotifyInput, "userId">,
  excludeUserId?: string,
) {
  const users = await prisma.user.findMany({
    where: {
      role,
      active: true,
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
    },
    select: { id: true },
  });
  await notifyUsers(
    users.map((u) => u.id),
    payload,
  );
}
