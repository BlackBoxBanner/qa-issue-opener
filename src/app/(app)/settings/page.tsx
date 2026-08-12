import { Suspense } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { PageLoading } from "@/components/page-loading";
import {
  DEFAULT_USER_PREFERENCES,
  normalizePreferences,
} from "@/lib/user-preferences";
import { SettingsClient } from "./settings-client";

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading settings" rows={5} />}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const session = await auth();
  const userId = session!.user.id;

  const [user, preference] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
      },
    }),
    prisma.userPreference.findUnique({ where: { userId } }),
  ]);

  return (
    <SettingsClient
      user={user}
      preferences={
        preference
          ? normalizePreferences(preference)
          : { ...DEFAULT_USER_PREFERENCES }
      }
    />
  );
}
