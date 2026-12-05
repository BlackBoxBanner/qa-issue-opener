import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { PageLoading } from "@/components/page-loading";
import { AdminUsersClient } from "@/features/admin/admin-users-client";

export default function AdminPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading people" rows={6} />}>
      <AdminUsersContent />
    </Suspense>
  );
}

async function AdminUsersContent() {
  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      active: true,
      createdAt: true,
      _count: { select: { issuesCreated: true, issuesAssigned: true } },
    },
  });

  return (
    <AdminUsersClient
      users={users.map((u) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
      }))}
    />
  );
}
