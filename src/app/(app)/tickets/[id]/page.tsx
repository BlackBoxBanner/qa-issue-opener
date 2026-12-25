import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { TicketDetailClient } from "@/features/tickets/ticket-detail-client";
import type { TicketDetail } from "@/features/tickets/ticket-types";
import { DetailLoading } from "@/components/page-loading";
import { getIssueCreateSettings } from "@/lib/app-settings";
import { ServiceError } from "@/lib/services/errors";
import { listActiveUsersForTicket } from "@/lib/services/ticket-users";
import { getTicket } from "@/lib/services/tickets";
import type { AppRole } from "@/lib/types";

export default function TicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <TicketContent params={params} />
    </Suspense>
  );
}

async function TicketContent({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;

  let ticket;
  let users;
  let createSettings;
  try {
    [ticket, users, createSettings] = await Promise.all([
      getTicket(id),
      listActiveUsersForTicket(),
      getIssueCreateSettings(),
    ]);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  return (
    <TicketDetailClient
      key={`${ticket.id}:${ticket.updatedAt}`}
      ticket={ticket as TicketDetail}
      users={users}
      userId={user.id}
      userRole={user.role as AppRole}
      requireMedia={createSettings.requireMedia}
      mediaHint={createSettings.mediaHint}
    />
  );
}
