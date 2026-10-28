import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { notifyRole, notifyUsers } from "@/lib/notifications";
import {
  canCompleteFeatureRequest,
  canCreateFeatureRequest,
  canMarkFeatureRequestFailed,
  canStartFeatureRequest,
  canCancelFeatureRequest,
  featureRequestActionsFor,
  type FeatureRequestAction,
  type SessionUser,
} from "@/lib/permissions";
import { revalidateFeatureRequestCaches } from "@/lib/revalidate-issues";
import {
  UNFINISHED_ISSUE_STATUSES,
  formatFeatureRequestStatusLabel,
  type AppFeatureRequestStatus,
} from "@/lib/types";
import type { z } from "zod";
import {
  featureRequestActionSchema,
  featureRequestCreateSchema,
} from "@/lib/validators";
import { ServiceError } from "@/lib/services/errors";

const PAGE_SIZE = 50;

type FeatureRequestCreateInput = z.infer<typeof featureRequestCreateSchema>;
type FeatureRequestActionInput = z.infer<typeof featureRequestActionSchema>;

const listSelect = {
  id: true,
  title: true,
  description: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  createdBy: {
    select: { id: true, name: true, username: true, role: true },
  },
  _count: {
    select: {
      issues: true,
    },
  },
} as const;

async function countUnfinishedIssues(featureRequestId: string) {
  return prisma.issue.count({
    where: {
      featureRequestId,
      status: { in: UNFINISHED_ISSUE_STATUSES },
    },
  });
}

export async function listFeatureRequests(filters: {
  status?: string;
  page?: number;
}) {
  const page = Math.max(1, filters.page ?? 1);
  const skip = (page - 1) * PAGE_SIZE;
  const where =
    filters.status &&
    ["OPEN", "IN_TESTING", "DONE", "FAILED", "CANCELLED"].includes(
      filters.status,
    )
      ? { status: filters.status as AppFeatureRequestStatus }
      : {};

  const [rows, total] = await Promise.all([
    prisma.featureRequest.findMany({
      where,
      select: listSelect,
      orderBy: { updatedAt: "desc" },
      take: PAGE_SIZE,
      skip,
    }),
    prisma.featureRequest.count({ where }),
  ]);

  const unfinishedCounts = await Promise.all(
    rows.map((row) => countUnfinishedIssues(row.id)),
  );

  return {
    featureRequests: rows.map((row, i) => ({
      ...row,
      unfinishedIssueCount: unfinishedCounts[i] ?? 0,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getFeatureRequestDetail(
  user: SessionUser,
  featureRequestId: string,
) {
  const featureRequest = await prisma.featureRequest.findUnique({
    where: { id: featureRequestId },
    include: {
      createdBy: {
        select: { id: true, name: true, username: true, role: true },
      },
      issues: {
        select: {
          id: true,
          title: true,
          status: true,
          scope: true,
          severity: true,
          updatedAt: true,
          createdBy: { select: { name: true } },
          assignee: { select: { name: true } },
        },
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  if (!featureRequest) {
    throw new ServiceError("Not found", 404);
  }

  const unfinishedIssueCount = featureRequest.issues.filter((issue) =>
    UNFINISHED_ISSUE_STATUSES.includes(
      issue.status as (typeof UNFINISHED_ISSUE_STATUSES)[number],
    ),
  ).length;

  const actions = featureRequestActionsFor(
    user.role,
    featureRequest.status,
    featureRequest.createdById,
    user.id,
  );

  return {
    ...featureRequest,
    unfinishedIssueCount,
    actions,
    createdAt: featureRequest.createdAt.toISOString(),
    updatedAt: featureRequest.updatedAt.toISOString(),
    issues: featureRequest.issues.map((issue) => ({
      ...issue,
      updatedAt: issue.updatedAt.toISOString(),
    })),
  };
}

export async function createFeatureRequest(
  user: SessionUser,
  input: FeatureRequestCreateInput,
) {
  if (!canCreateFeatureRequest(user.role)) {
    throw new ServiceError("Only developers can create feature requests", 403);
  }

  const featureRequest = await prisma.featureRequest.create({
    data: {
      title: input.title,
      description: input.description,
      createdById: user.id,
    },
    include: {
      createdBy: { select: { id: true, name: true, username: true } },
    },
  });

  await notifyRole(
    "QA",
    {
      featureRequestId: featureRequest.id,
      type: "FEATURE_REQUEST_CREATED",
      title: "New feature request",
      body: `${user.name} requested QA for “${featureRequest.title}”`,
    },
    user.id,
  );

  await recordActivity({
    actorId: user.id,
    action: "feature_request.create",
    targetType: "feature_request",
    targetId: featureRequest.id,
    summary: `Created feature request “${featureRequest.title}”`,
  });

  revalidateFeatureRequestCaches();
  return featureRequest;
}

async function setFeatureRequestStatus(
  featureRequestId: string,
  nextStatus: AppFeatureRequestStatus,
  actor: SessionUser,
  notifyCreator: boolean,
) {
  const updated = await prisma.featureRequest.update({
    where: { id: featureRequestId },
    data: { status: nextStatus },
    include: {
      createdBy: { select: { id: true, name: true } },
    },
  });

  if (notifyCreator && updated.createdById !== actor.id) {
    await notifyUsers([updated.createdById], {
      featureRequestId,
      type: "FEATURE_REQUEST_STATUS_CHANGED",
      title: "Feature request updated",
      body: `“${updated.title}” is now ${formatFeatureRequestStatusLabel(nextStatus)}`,
    });
  }

  await recordActivity({
    actorId: actor.id,
    action: "feature_request.status",
    targetType: "feature_request",
    targetId: featureRequestId,
    summary: `Set “${updated.title}” to ${formatFeatureRequestStatusLabel(nextStatus)}`,
  });

  revalidateFeatureRequestCaches();
  return updated;
}

export async function applyFeatureRequestAction(
  user: SessionUser,
  featureRequestId: string,
  input: FeatureRequestActionInput,
) {
  const featureRequest = await prisma.featureRequest.findUnique({
    where: { id: featureRequestId },
  });
  if (!featureRequest) {
    throw new ServiceError("Not found", 404);
  }

  const action = input.action as FeatureRequestAction;
  const allowed = featureRequestActionsFor(
    user.role,
    featureRequest.status,
    featureRequest.createdById,
    user.id,
  );
  if (!allowed.includes(action)) {
    throw new ServiceError(
      allowed.length === 0
        ? "You cannot change this feature request"
        : `Action “${action}” is not allowed from ${formatFeatureRequestStatusLabel(featureRequest.status)}`,
      400,
    );
  }

  if (action === "start") {
    if (!canStartFeatureRequest(user.role)) {
      throw new ServiceError("Forbidden", 403);
    }
    return setFeatureRequestStatus(featureRequestId, "IN_TESTING", user, true);
  }

  if (action === "complete") {
    if (!canCompleteFeatureRequest(user.role)) {
      throw new ServiceError("Forbidden", 403);
    }
    const unfinished = await countUnfinishedIssues(featureRequestId);
    if (unfinished > 0) {
      throw new ServiceError(
        "Cannot complete while linked issues are still open",
        400,
      );
    }
    return setFeatureRequestStatus(featureRequestId, "DONE", user, true);
  }

  if (action === "fail") {
    if (!canMarkFeatureRequestFailed(user.role)) {
      throw new ServiceError("Forbidden", 403);
    }
    return setFeatureRequestStatus(featureRequestId, "FAILED", user, true);
  }

  if (action === "cancel") {
    if (
      !canCancelFeatureRequest(user.role, featureRequest.createdById, user.id)
    ) {
      throw new ServiceError("Forbidden", 403);
    }
    return setFeatureRequestStatus(featureRequestId, "CANCELLED", user, true);
  }

  throw new ServiceError("Unknown action", 400);
}

/**
 * Recompute FAILED / DONE from linked issues.
 * Never changes CANCELLED. Never un-cancels.
 * IN_TESTING with zero unfinished stays IN_TESTING (QA must Complete).
 */
export async function recomputeFeatureRequestStatus(
  featureRequestId: string | null | undefined,
) {
  if (!featureRequestId) return null;

  const featureRequest = await prisma.featureRequest.findUnique({
    where: { id: featureRequestId },
    select: { id: true, status: true, title: true, createdById: true },
  });
  if (!featureRequest) return null;
  if (featureRequest.status === "CANCELLED") {
    return featureRequest;
  }

  const unfinished = await countUnfinishedIssues(featureRequestId);

  if (unfinished > 0 && featureRequest.status !== "FAILED") {
    const updated = await prisma.featureRequest.update({
      where: { id: featureRequestId },
      data: { status: "FAILED" },
    });
    await notifyUsers([featureRequest.createdById], {
      featureRequestId,
      type: "FEATURE_REQUEST_STATUS_CHANGED",
      title: "Feature request failed",
      body: `“${featureRequest.title}” moved to Failed (linked bugs)`,
    });
    revalidateFeatureRequestCaches();
    return updated;
  }

  if (unfinished === 0 && featureRequest.status === "FAILED") {
    const updated = await prisma.featureRequest.update({
      where: { id: featureRequestId },
      data: { status: "DONE" },
    });
    await notifyUsers([featureRequest.createdById], {
      featureRequestId,
      type: "FEATURE_REQUEST_STATUS_CHANGED",
      title: "Feature request done",
      body: `“${featureRequest.title}” is now Done`,
    });
    revalidateFeatureRequestCaches();
    return updated;
  }

  return featureRequest;
}

export async function listOpenFeatureRequestsForPicker() {
  return prisma.featureRequest.findMany({
    where: {
      status: { in: ["OPEN", "IN_TESTING", "FAILED"] },
    },
    select: { id: true, title: true, status: true },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
}
