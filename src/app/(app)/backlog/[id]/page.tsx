import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { BacklogDetailClient } from "@/features/backlog/backlog-detail-client";
import type { BacklogDetail } from "@/features/backlog/backlog-types";
import { ChatLoading, DetailLoading } from "@/components/page-loading";
import { IssueChat } from "@/components/issue-chat";
import { canChat } from "@/lib/permissions";
import { ServiceError } from "@/lib/services/errors";
import { getBacklogItem, listProjectEpics } from "@/lib/services/backlog";
import { listFunctionalRequirementsForBacklogItem } from "@/lib/services/functional-requirements";
import { listActiveUsersForTicket } from "@/lib/services/ticket-users";
import {
  listThreadMessages,
  resolveBacklogThread,
} from "@/lib/services/chat";
import type { AppRole } from "@/lib/types";

export default function BacklogItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <BacklogItemContent params={params} />
    </Suspense>
  );
}

async function BacklogItemContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;

  let item;
  try {
    item = await getBacklogItem(id);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const [{ epics }, users, linkedRequirements] = await Promise.all([
    listProjectEpics(item.projectId),
    listActiveUsersForTicket(),
    listFunctionalRequirementsForBacklogItem(item.id),
  ]);

  return (
    <BacklogDetailClient
      item={item as BacklogDetail}
      epics={epics}
      users={users}
      linkedRequirements={linkedRequirements}
      userId={user.id}
      userRole={user.role as AppRole}
      chatSlot={
        <Suspense fallback={<ChatLoading />}>
          <BacklogChatSection
            itemId={item.id}
            userId={user.id}
            canPost={canChat(user.role as AppRole)}
          />
        </Suspense>
      }
    />
  );
}

async function BacklogChatSection({
  itemId,
  userId,
  canPost,
}: {
  itemId: string;
  userId: string;
  canPost: boolean;
}) {
  const thread = await resolveBacklogThread(itemId);
  const { messages, hasMore } = await listThreadMessages(thread, { limit: 50 });
  return (
    <IssueChat
      threadPath={`/api/backlog-items/${itemId}/messages`}
      titleKey="backlog.chatTitle"
      subtitleKey="backlog.chatSubtitle"
      initialMessages={messages}
      currentUserId={userId}
      initialHasMore={hasMore}
      canPost={canPost}
    />
  );
}
