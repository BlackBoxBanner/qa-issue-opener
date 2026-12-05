import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { PageLoading } from "@/components/page-loading";
import { AdminSettingsClient } from "@/features/admin/settings-client";

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading workspace settings" rows={4} />}>
      <AdminSettingsContent />
    </Suspense>
  );
}

async function AdminSettingsContent() {
  const settings = await prisma.appSetting.findMany({ orderBy: { key: "asc" } });
  return <AdminSettingsClient settings={settings} />;
}
