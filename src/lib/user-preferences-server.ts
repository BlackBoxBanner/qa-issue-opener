import { prisma } from "@/lib/db";
import {
  DEFAULT_USER_PREFERENCES,
  normalizePreferences,
  type UserPreferences,
} from "@/lib/user-preferences";

export async function getUserPreferences(
  userId: string,
): Promise<UserPreferences> {
  const { preferences } = await getUserPreferenceState(userId);
  return preferences;
}

export async function getUserPreferenceState(userId: string): Promise<{
  preferences: UserPreferences;
  persisted: boolean;
}> {
  const row = await prisma.userPreference.findUnique({
    where: { userId },
  });
  if (!row) {
    return {
      preferences: { ...DEFAULT_USER_PREFERENCES },
      persisted: false,
    };
  }
  return {
    preferences: normalizePreferences(row),
    persisted: true,
  };
}

export async function upsertUserPreferences(
  userId: string,
  data: Partial<UserPreferences>,
): Promise<UserPreferences> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!user) {
    throw new Response(
      JSON.stringify({
        error: "Session is out of date. Please sign out and sign in again.",
      }),
      { status: 401, headers: { "Content-Type": "application/json" } },
    );
  }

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
