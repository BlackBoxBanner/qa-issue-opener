import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { getSettingValue } from "@/lib/settings";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, orgName] = await Promise.all([
    auth(),
    getSettingValue("org_name", "QA Issue Opener"),
  ]);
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
      orgName={orgName}
    >
      {children}
    </AppShell>
  );
}
