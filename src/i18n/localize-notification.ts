import type { TranslateFn } from "@/i18n/t";
import { statusLabel } from "@/i18n/labels";

const TITLE_KEY_BY_ENGLISH: Record<string, string> = {
  "New issue opened": "notifications.title_newIssue",
  "Issue re-opened": "notifications.title_reopened",
  "Issue cancelled": "notifications.title_cancelled",
  "Issue in progress": "notifications.title_inProgress",
  "Issue status updated": "notifications.title_statusUpdated",
  "Issue assigned to you": "notifications.title_assigned",
  "New chat message": "notifications.title_chat",
  "New feature request": "notifications.title_featureRequestCreated",
  "Feature request updated": "notifications.title_featureRequestUpdated",
  "Feature request failed": "notifications.title_featureRequestFailed",
  "Feature request done": "notifications.title_featureRequestDone",
  "Bug linked to your feature request": "notifications.title_newIssue",
};

type NotificationLike = {
  type?: string;
  title: string;
  body: string;
  issue?: { id: string; title: string } | null;
  featureRequest?: { id: string; title: string } | null;
};

export function localizeNotification(
  n: NotificationLike,
  t: TranslateFn,
): { title: string; body: string } {
  const issueTitle = n.issue?.title;
  const titleKey = TITLE_KEY_BY_ENGLISH[n.title];
  const title = titleKey ? t(titleKey) : n.title;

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
    n.title === "Issue status updated"
  ) {
    const statusMatch = n.body.match(/is now (.+)$/);
    const extractedTitle =
      issueTitle ?? n.body.match(/[“"](.+)[”"]/)?.[1] ?? "";
    const statusText = statusMatch?.[1];
    if (extractedTitle && statusText) {
      // statusText is English label from formatIssueStatusLabel; map common labels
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

  if (
    n.type === "FEATURE_REQUEST_CREATED" ||
    n.title === "New feature request"
  ) {
    const match = n.body.match(/^(.+?) requested QA for [“"](.+)[”"]$/);
    if (match?.[1] && match[2]) {
      return {
        title,
        body: t("notifications.body_featureRequestCreated", {
          name: match[1],
          title: match[2],
        }),
      };
    }
  }

  if (
    n.type === "FEATURE_REQUEST_STATUS_CHANGED" ||
    n.title === "Feature request updated" ||
    n.title === "Feature request failed" ||
    n.title === "Feature request done"
  ) {
    const statusMatch = n.body.match(/is now (.+)$/);
    const extractedTitle =
      n.featureRequest?.title ?? n.body.match(/[“"](.+)[”"]/)?.[1] ?? "";
    const statusText = statusMatch?.[1];
    if (extractedTitle && statusText) {
      return {
        title,
        body: t("notifications.body_featureRequestStatus", {
          title: extractedTitle,
          status: statusText,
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
  Resolved: "RESOLVED",
  Cancel: "CLOSED",
  "Re-open": "REOPENED",
};

function reverseStatusLabel(label: string): string | undefined {
  return EN_STATUS_LABELS[label];
}
