import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { DEFAULT_ORG_NAME, OrgName } from "@/components/org-name";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <AppShell
      user={{
        name: session.user.name ?? "",
        username: session.user.username,
        role: session.user.role,
      }}
      orgName={DEFAULT_ORG_NAME}
      orgNameSlot={
        <Suspense fallback={DEFAULT_ORG_NAME}>
          <OrgName />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
