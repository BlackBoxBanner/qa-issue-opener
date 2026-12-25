import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";

export type ActiveDeveloper = {
  id: string;
  name: string;
  username: string;
};

async function fetchActiveDevelopers(): Promise<ActiveDeveloper[]> {
  return prisma.user.findMany({
    where: { role: "DEVELOPER", active: true },
    select: { id: true, name: true, username: true },
    orderBy: { name: "asc" },
  });
}

/** Short-lived cache — developer roster changes rarely. */
export const getActiveDevelopers = unstable_cache(
  fetchActiveDevelopers,
  ["active-developers"],
  { revalidate: 60, tags: ["users"] },
);
