import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import {
  DEFAULT_USER_PREFERENCES,
  normalizePreferences,
  type UserPreferences,
} from "@/lib/user-preferences";

function userPrefsTag(userId: string) {
  return `user-prefs:${userId}`;
}

export async function getUserPreferences(
  userId: string,
): Promise<UserPreferences> {
  const { preferences } = await getUserPreferenceState(userId);
  return preferences;
}

async function fetchUserPreferenceState(userId: string): Promise<{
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

export const getUserPreferenceState = cache(async function getUserPreferenceState(
  userId: string,
): Promise<{
  preferences: UserPreferences;
  persisted: boolean;
}> {
  return unstable_cache(
    () => fetchUserPreferenceState(userId),
    ["user-prefs", userId],
    { revalidate: 60, tags: [userPrefsTag(userId)] },
  )();
});

export async function upsertUserPreferences(
  userId: string,
  data: Partial<UserPreferences>,
): Promise<UserPreferences> {
  const currentState = await fetchUserPreferenceState(userId);
  const current = currentState.preferences;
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

  let row;
  try {
    row = await prisma.userPreference.upsert({
      where: { userId },
      create: { userId, ...next },
      update: { ...next },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2003"
    ) {
      throw new Response(
        JSON.stringify({
          error: "Session is out of date. Please sign out and sign in again.",
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      );
    }
    throw error;
  }

  revalidateTag(userPrefsTag(userId), "max");
  return normalizePreferences(row);
}
