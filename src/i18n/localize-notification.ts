import type { TranslateFn } from "@/i18n/t";
import { statusLabel } from "@/i18n/labels";

const TITLE_KEY_BY_ENGLISH: Record<string, string> = {
  "New issue opened": "notifications.title_newIssue",
  "Issue re-opened": "notifications.title_reopened",
  "Issue cancelled": "notifications.title_cancelled",
  "Issue in progress": "notifications.title_inProgress",
  "Sent back to QA": "notifications.title_sentBackToQa",
  "Issue status updated": "notifications.title_statusUpdated",
  "Issue assigned to you": "notifications.title_assigned",
  "New chat message": "notifications.title_chat",
};

type NotificationLike = {
  type?: string;
  title: string;
  body: string;
  issue?: { id: string; title: string } | null;
  ticket?: { id: string; title: string } | null;
  backlogItem?: { id: string; title?: string } | null;
  task?: {
    id: string;
    description?: string;
    backlogItem?: { code: string; title: string } | null;
  } | null;
};

export function localizeNotification(
  n: NotificationLike,
  t: TranslateFn,
): { title: string; body: string } {
  const issueTitle =
    n.ticket?.title ?? n.backlogItem?.title ?? n.issue?.title;
  const titleKey = TITLE_KEY_BY_ENGLISH[n.title];
  const title = titleKey ? t(titleKey) : n.title;

  if (n.type === "TICKET_NEEDS_INFO" || n.title === "Ticket needs more information") {
    const colon = n.body.indexOf(": ");
    const name = colon > 0 ? n.body.slice(0, colon) : "";
    const message = colon > 0 ? n.body.slice(colon + 2) : n.body;
    return {
      title: t("notifications.title_ticketNeedsInfo"),
      body: name
        ? t("notifications.body_ticketNeedsInfo", { name, message })
        : message,
    };
  }

  if (n.type === "TICKET_ACKNOWLEDGED" || n.title === "Ticket acknowledged") {
    const extractedTitle =
      issueTitle ?? n.body.match(/[“"](.+)[”"]/)?.[1] ?? "";
    return {
      title: t("notifications.title_ticketAcknowledged"),
      body: extractedTitle
        ? t("notifications.body_ticketAcknowledged", {
            ticketTitle: extractedTitle,
          })
        : n.body,
    };
  }

  if (n.type === "TASK_QA_FAILED" || n.title === "QA failed") {
    const code =
      n.task?.backlogItem?.code ??
      n.body.match(/[“"](.+?)[”"]/)?.[1] ??
      "";
    return {
      title: t("notifications.title_taskQaFailed"),
      body: code
        ? t("notifications.body_taskQaFailed", { code })
        : n.body,
    };
  }

  if (n.type === "TASK_QA_PASSED" || n.title === "QA passed") {
    const code =
      n.task?.backlogItem?.code ??
      n.body.match(/[“"](.+?)[”"]/)?.[1] ??
      "";
    return {
      title: t("notifications.title_taskQaPassed"),
      body: code
        ? t("notifications.body_taskQaPassed", { code })
        : n.body,
    };
  }

  if (n.type === "SPRINT_ASSIGNED" || n.title === "Assigned to sprint") {
    const match = n.body.match(/[“"](.+?)[”"] was assigned to (.+)$/);
    const code = match?.[1] ?? n.backlogItem?.title ?? "";
    const sprintName = match?.[2] ?? "";
    return {
      title: t("notifications.title_sprintAssigned"),
      body:
        code && sprintName
          ? t("notifications.body_sprintAssigned", { code, sprintName })
          : n.body,
    };
  }

  if (n.type === "TICKET_TRIAGED" || n.title === "Ticket sent to backlog") {
    const extractedTitle =
      issueTitle ?? n.body.match(/[“"](.+)[”"]/)?.[1] ?? "";
    return {
      title: t("notifications.title_ticketTriaged"),
      body: extractedTitle
        ? t("notifications.body_ticketTriaged", { ticketTitle: extractedTitle })
        : n.body,
    };
  }

  if (n.type === "ISSUE_CREATED" || n.title === "New issue opened") {
    const match = n.body.match(/^(.+?) created [“"](.+)[”"]$/);
    const name = match?.[1] ?? "";
    const extractedTitle = issueTitle ?? match?.[2] ?? "";
    if (name && extractedTitle) {
      return {
        title,
        body: t("notifications.body_newIssue", {
          name,
          issueTitle: extractedTitle,
        }),
      };
    }
  }

  if (n.type === "ISSUE_ASSIGNED" || n.title === "Issue assigned to you") {
    const extractedTitle =
      issueTitle ?? n.body.match(/[“"](.+)[”"]/)?.[1] ?? "";
    if (extractedTitle) {
      return {
        title,
        body: t("notifications.body_assigned", { issueTitle: extractedTitle }),
      };
    }
  }

  if (
    n.type === "ISSUE_STATUS_CHANGED" ||
    n.type === "ISSUE_REOPENED" ||
    n.type === "ISSUE_ACKNOWLEDGED" ||
    n.title === "Issue re-opened" ||
    n.title === "Issue cancelled" ||
    n.title === "Issue in progress" ||
    n.title === "Sent back to QA" ||
    n.title === "Issue status updated"
  ) {
    const statusMatch = n.body.match(/is now (.+)$/);
    const extractedTitle =
      issueTitle ?? n.body.match(/[“"](.+)[”"]/)?.[1] ?? "";
    const statusText = statusMatch?.[1];
    if (extractedTitle && statusText) {
      const statusFromLabel = reverseStatusLabel(statusText);
      const localizedStatus = statusFromLabel
        ? statusLabel(statusFromLabel, t)
        : statusText;
      return {
        title,
        body: t("notifications.body_status", {
          issueTitle: extractedTitle,
          status: localizedStatus,
        }),
      };
    }
  }

  if (n.type === "CHAT_MESSAGE" || n.title === "New chat message") {
    const colon = n.body.indexOf(": ");
    if (colon > 0) {
      return {
        title,
        body: t("notifications.body_chat", {
          name: n.body.slice(0, colon),
          snippet: n.body.slice(colon + 2),
        }),
      };
    }
  }

  return { title, body: n.body };
}

const EN_STATUS_LABELS: Record<string, string> = {
  Backlog: "OPEN",
  "In Progress": "IN_PROGRESS",
  "Deploy Pending": "DEPLOY_PENDING",
  "Ready to Ship": "READY_TO_SHIP",
  "Send back to QA": "SENT_BACK_TO_QA",
  Resolved: "RESOLVED",
  Cancel: "CLOSED",
  "Re-open": "REOPENED",
};

function reverseStatusLabel(label: string): string | undefined {
  return EN_STATUS_LABELS[label];
}
