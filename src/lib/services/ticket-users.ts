import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";

const ticketUserSelect = {
  id: true,
  name: true,
  username: true,
  role: true,
} as const;

export type TicketUserOption = {
  id: string;
  name: string;
  username: string;
  role: string;
};

async function fetchActiveUsersForTicket(): Promise<TicketUserOption[]> {
  return prisma.user.findMany({
    where: { active: true },
    select: ticketUserSelect,
    orderBy: { name: "asc" },
  });
}

/** Short-lived cache — active user roster changes rarely. */
export const listActiveUsersForTicket = unstable_cache(
  fetchActiveUsersForTicket,
  ["active-ticket-users"],
  { revalidate: 60, tags: ["users"] },
);