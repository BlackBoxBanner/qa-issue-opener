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

export async function listActiveUsersForTicket(): Promise<TicketUserOption[]> {
  return prisma.user.findMany({
    where: { active: true },
    select: ticketUserSelect,
    orderBy: { name: "asc" },
  });
}