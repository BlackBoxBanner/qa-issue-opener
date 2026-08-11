import { prisma } from "@/lib/db";
import { AdminSettingsClient } from "./settings-client";

export default async function AdminSettingsPage() {
  const settings = await prisma.appSetting.findMany({ orderBy: { key: "asc" } });
  return <AdminSettingsClient settings={settings} />;
}
