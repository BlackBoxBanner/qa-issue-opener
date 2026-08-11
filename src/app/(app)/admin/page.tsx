import { prisma } from "@/lib/db";
import { AdminUsersClient } from "./admin-users-client";

export default async function AdminPage() {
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

  return <AdminUsersClient users={JSON.parse(JSON.stringify(users))} />;
}
