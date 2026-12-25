import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/layout/app-shell";
import { DEFAULT_ORG_NAME, OrgName } from "@/components/org-name";
import { ThemeSync } from "@/components/theme-sync";
import { LocaleSync } from "@/i18n/locale-sync";
import { listUserProjectNavs } from "@/lib/services/projects";
import { getUserPreferenceState } from "@/lib/user-preferences-server";
import type { AppRole } from "@/lib/types";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const [{ preferences, persisted }, projects] = await Promise.all([
    getUserPreferenceState(session.user.id),
    listUserProjectNavs({
      id: session.user.id,
      role: session.user.role as AppRole,
    }),
  ]);

  return (
    <AppShell
      user={{
        name: session.user.name ?? "",
        username: session.user.username,
        role: session.user.role,
      }}
      projects={projects}
      orgName={DEFAULT_ORG_NAME}
      orgNameSlot={
        <Suspense fallback={DEFAULT_ORG_NAME}>
          <OrgName />
        </Suspense>
      }
    >
      <ThemeSync theme={preferences.theme} density={preferences.density} />
      <LocaleSync locale={preferences.locale} persisted={persisted} />
      {children}
    </AppShell>
  );
}
