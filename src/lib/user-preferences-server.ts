import { prisma } from "@/lib/db";
import {
  DEFAULT_USER_PREFERENCES,
  normalizePreferences,
  type UserPreferences,
} from "@/lib/user-preferences";

export async function getUserPreferences(
  userId: string,
): Promise<UserPreferences> {
  const row = await prisma.userPreference.findUnique({
    where: { userId },
  });
  if (!row) return { ...DEFAULT_USER_PREFERENCES };
  return normalizePreferences(row);
}

export async function upsertUserPreferences(
  userId: string,
  data: Partial<UserPreferences>,
): Promise<UserPreferences> {
  const current = await getUserPreferences(userId);
  const next = normalizePreferences({
    theme: data.theme ?? current.theme,
    density: data.density ?? current.density,
    locale: data.locale ?? current.locale,
    defaultIssueScope: data.defaultIssueScope ?? current.defaultIssueScope,
    defaultIssueStatus: data.defaultIssueStatus ?? current.defaultIssueStatus,
    defaultIssueArea: data.defaultIssueArea ?? current.defaultIssueArea,
    mutedNotificationTypes:
      data.mutedNotificationTypes ?? current.mutedNotificationTypes,
  });

  const row = await prisma.userPreference.upsert({
    where: { userId },
    create: { userId, ...next },
    update: { ...next },
  });

  return normalizePreferences(row);
}
