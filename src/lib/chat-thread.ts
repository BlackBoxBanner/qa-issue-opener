export type ChatThread =
  | { kind: "issue"; issueId: string }
  | { kind: "backlog_item"; backlogItemId: string; issueId?: string | null }
  | { kind: "task"; taskId: string };

export type ChatMessageTarget = {
  issueId: string | null;
  backlogItemId: string | null;
  taskId: string | null;
};

/** Prisma `where` for listing a thread, including legacy issue chat on migrated BUGs. */
export function chatMessageWhere(thread: ChatThread) {
  if (thread.kind === "issue") {
    return { issueId: thread.issueId };
  }
  if (thread.kind === "task") {
    return { taskId: thread.taskId };
  }
  if (thread.issueId) {
    return {
      OR: [
        { backlogItemId: thread.backlogItemId },
        { issueId: thread.issueId },
      ],
    };
  }
  return { backlogItemId: thread.backlogItemId };
}

export function messageBelongsToThread(
  message: ChatMessageTarget,
  thread: ChatThread,
): boolean {
  if (thread.kind === "issue") {
    return message.issueId === thread.issueId;
  }
  if (thread.kind === "task") {
    return message.taskId === thread.taskId;
  }
  return (
    message.backlogItemId === thread.backlogItemId ||
    Boolean(thread.issueId && message.issueId === thread.issueId)
  );
}

export function chatCreateData(
  thread: ChatThread,
  authorId: string,
  body: string,
) {
  if (thread.kind === "issue") {
    return { authorId, body, issueId: thread.issueId };
  }
  if (thread.kind === "task") {
    return { authorId, body, taskId: thread.taskId };
  }
  return { authorId, body, backlogItemId: thread.backlogItemId };
}

export function notificationHref(n: {
  task?: { id: string } | null;
  ticket?: { id: string } | null;
  backlogItem?: { id: string } | null;
  issue?: { id: string } | null;
}): string {
  if (n.task?.id) return `/tasks/${n.task.id}`;
  if (n.ticket?.id) return `/tickets/${n.ticket.id}`;
  if (n.backlogItem?.id) return `/backlog/${n.backlogItem.id}`;
  if (n.issue?.id) return `/issues/${n.issue.id}`;
  return "/";
}
