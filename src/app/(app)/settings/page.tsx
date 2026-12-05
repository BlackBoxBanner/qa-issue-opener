import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { PageLoading } from "@/components/page-loading";
import {
  DEFAULT_USER_PREFERENCES,
  normalizePreferences,
} from "@/lib/user-preferences";
import { SettingsClient } from "@/features/settings/settings-client";

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading settings" rows={5} />}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  const userId = session.user.id;

  const [user, preference] = await Promise.all([
    prisma.user.findUnique({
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

  // Stale JWT after DB reset/switch — force re-login.
  if (!user) {
    redirect("/login");
  }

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
