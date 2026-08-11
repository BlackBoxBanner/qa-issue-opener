import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { getSettingValue } from "@/lib/settings";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const orgName = await getSettingValue("org_name", "QA Issue Opener");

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
