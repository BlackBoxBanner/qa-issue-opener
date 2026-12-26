import { recordActivity } from "@/lib/activity-log";
import { allocateIssueCode } from "@/lib/allocate-issue-code";
import { getIssueCreateSettings } from "@/lib/app-settings";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import {
  canAcknowledgeTicket,
  canBeginAcknowledging,
  canCancelTicket,
  canCompleteAcknowledging,
  canCreateTicket,
  canEditTicketAsAcknowledger,
  canReleaseAcknowledging,
  canRequestTicketInfo,
  canRespondToTicketInfo,
  canTriageTicket,
  type SessionUser,
} from "@/lib/permissions";
import { ServiceError } from "@/lib/services/errors";
import {
  assertProjectAcceptsWrites,
  getProject,
} from "@/lib/services/projects";
import { ticketIntakeMediaUrls } from "@/lib/ticket-intake";
import {
  acknowledgementEffortMinutes,
  assertTicketTransition,
  backlogKindFromTicketType,
  effortHoursToMinutes,
  effortMinutesToHours,
  TicketTransitionError,
  type TicketStatus,
  type TicketType,
} from "@/lib/ticket-workflow";
import { getCurrentWorkspace, getDefaultProject } from "@/lib/workspace";
import type { z } from "zod";
import {
  ticketCreateSchema,
  ticketRequestInfoSchema,
  ticketTriageSchema,
  ticketUpdateSchema,
} from "@/lib/validators";

const PAGE_SIZE = 50;

const userSelect = {
  id: true,
  name: true,
  username: true,
  role: true,
} as const;

type TicketCreateInput = z.infer<typeof ticketCreateSchema>;
type TicketUpdateInput = z.infer<typeof ticketUpdateSchema>;
type TicketRequestInfoInput = z.infer<typeof ticketRequestInfoSchema>;
type TicketTriageInput = z.infer<typeof ticketTriageSchema>;

function intakeFieldsFromUpdate(
  input: TicketUpdateInput,
  currentAffectedAudience: string,
) {
  const data: Record<string, string | string[]> = {};
  if (input.requestById !== undefined) data.requestById = input.requestById;
  if (input.recordById !== undefined) data.recordById = input.recordById;
  if (input.affectedAudience !== undefined) {
    data.affectedAudience = input.affectedAudience;
  }
  const effectiveAudience =
    input.affectedAudience !== undefined
      ? input.affectedAudience
      : currentAffectedAudience;
  if (input.affectedAudienceOther !== undefined) {
    data.affectedAudienceOther =
      effectiveAudience === "OTHER" ? input.affectedAudienceOther : "";
  } else if (
    input.affectedAudience !== undefined &&
    input.affectedAudience !== "OTHER"
  ) {
    data.affectedAudienceOther = "";
  }
  if (input.affectedReach !== undefined)
    data.affectedReach = input.affectedReach;
  if (input.affectedEmotion !== undefined) {
    data.affectedEmotion = input.affectedEmotion;
  }
  if (input.screenshotUrls !== undefined) {
    data.screenshotUrls = input.screenshotUrls;
  }
  if (input.wireframeUrls !== undefined) {
    data.wireframeUrls = input.wireframeUrls;
  }
  if (input.videoUrls !== undefined) data.videoUrls = input.videoUrls;
  if (input.issueNotes !== undefined) data.issueNotes = input.issueNotes;
  return data;
}

function hasIntakeUpdate(input: TicketUpdateInput) {
  return (
    input.requestById !== undefined ||
    input.recordById !== undefined ||
    input.affectedAudience !== undefined ||
    input.affectedAudienceOther !== undefined ||
    input.affectedReach !== undefined ||
    input.affectedEmotion !== undefined ||
    input.screenshotUrls !== undefined ||
    input.wireframeUrls !== undefined ||
    input.videoUrls !== undefined ||
    input.issueNotes !== undefined
  );
}

function wrapTransition(from: TicketStatus, to: TicketStatus) {
  try {
    assertTicketTransition(from, to);
  } catch (error) {
    if (error instanceof TicketTransitionError) {
      throw new ServiceError(error.message, 400);
    }
    throw error;
  }
}

function revalidateTicketCaches(ticketId?: string) {
  revalidateIssueCaches();
  revalidatePath("/tickets");
  if (ticketId) revalidatePath(`/tickets/${ticketId}`);
}

async function assertActiveUsers(userIds: Array<string | undefined>) {
  const unique = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return;
  const count = await prisma.user.count({
    where: { id: { in: unique }, active: true },
  });
  if (count !== unique.length) {
    throw new ServiceError("Selected user is not active", 400);
  }
}

function wrapAckEffortError(error: unknown): never {
  if (error instanceof RangeError && /between 1 and/i.test(error.message)) {
    throw new ServiceError(
      "Acknowledgement session exceeded 7 days (10,080 minutes). Release the claim and restart acknowledging.",
      400,
    );
  }
  throw new ServiceError(
    error instanceof Error ? error.message : "Invalid acknowledgement effort",
    400,
  );
}

function serializeTicket<
  T extends {
    createdAt: Date;
    updatedAt: Date;
    acknowledgingStartedAt: Date | null;
    acknowledgedAt: Date | null;
    acknowledgementEffort: number | null;
  },
>(ticket: T) {
  return {
    ...ticket,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    acknowledgingStartedAt:
      ticket.acknowledgingStartedAt?.toISOString() ?? null,
    acknowledgedAt: ticket.acknowledgedAt?.toISOString() ?? null,
    acknowledgementEffortHours:
      ticket.acknowledgementEffort != null
        ? effortMinutesToHours(ticket.acknowledgementEffort)
        : null,
  };
}

const acknowledgingFieldsClear = {
  acknowledgingById: null,
  acknowledgingStartedAt: null,
} as const;

const ticketInclude = {
  openedBy: { select: userSelect },
  requestBy: { select: userSelect },
  recordBy: { select: userSelect },
  acknowledgingBy: { select: userSelect },
  acknowledgedBy: { select: userSelect },
  project: { select: { id: true, key: true, name: true, status: true } },
  backlogItem: { select: { id: true, code: true, kind: true, title: true } },
} as const;

async function workspaceTicketWhere(id?: string) {
  const workspace = await getCurrentWorkspace();
  return {
    ...(id ? { id } : {}),
    project: { workspaceId: workspace.id },
  };
}

async function getTicketOrThrow(id: string) {
  const ticket = await prisma.ticket.findFirst({
    where: await workspaceTicketWhere(id),
    include: ticketInclude,
  });
  if (!ticket) {
    throw new ServiceError("Ticket not found", 404);
  }
  return ticket;
}

export async function listTickets(
  user: SessionUser,
  filters: {
    mine?: boolean;
    status?: string;
    projectId?: string;
    q?: string;
    page?: number;
  },
) {
  const page = Math.max(1, filters.page ?? 1);
  const skip = (page - 1) * PAGE_SIZE;
  const statuses = (filters.status ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean) as TicketStatus[];
  const trimmedQ = filters.q?.trim();

  const andClauses: Prisma.TicketWhereInput[] = [];
  if (filters.mine) {
    andClauses.push({
      OR: [{ openedById: user.id }, { requestById: user.id }],
    });
  }
  if (trimmedQ) {
    andClauses.push({
      OR: [
        { title: { contains: trimmedQ, mode: "insensitive" } },
        { description: { contains: trimmedQ, mode: "insensitive" } },
      ],
    });
  }

  const where: Prisma.TicketWhereInput = {
    ...(await workspaceTicketWhere()),
    ...(andClauses.length > 0 ? { AND: andClauses } : {}),
    ...(statuses.length === 1
      ? { status: statuses[0] }
      : statuses.length > 1
        ? { status: { in: statuses } }
        : {}),
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
  };

  const [tickets, total] = await Promise.all([
    prisma.ticket.findMany({
      where,
      include: ticketInclude,
      orderBy: { updatedAt: "desc" },
      take: PAGE_SIZE,
      skip,
    }),
    prisma.ticket.count({ where }),
  ]);

  return {
    tickets: tickets.map(serializeTicket),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getTicket(id: string) {
  return serializeTicket(await getTicketOrThrow(id));
}

export async function createTicket(
  user: SessionUser,
  input: TicketCreateInput,
) {
  if (!canCreateTicket(user.role)) {
    throw new ServiceError("Forbidden", 403);
  }

  const project = input.projectId
    ? await getProject(input.projectId)
    : await getDefaultProject();
  assertProjectAcceptsWrites(project);
  await assertActiveUsers([input.requestById, input.recordById]);

  const ticket = await prisma.ticket.create({
    data: {
      projectId: project.id,
      title: input.title,
      description: input.description,
      status: "OPEN",
      openedById: user.id,
      requestById: input.requestById,
      recordById: input.recordById,
      affectedAudience: input.affectedAudience,
      affectedAudienceOther:
        input.affectedAudience === "OTHER" ? input.affectedAudienceOther : "",
      affectedReach: input.affectedReach,
      affectedEmotion: input.affectedEmotion,
      screenshotUrls: input.screenshotUrls,
      wireframeUrls: input.wireframeUrls,
      videoUrls: input.videoUrls,
      issueNotes: input.issueNotes,
    },
    include: ticketInclude,
  });

  await recordActivity({
    actorId: user.id,
    action: "ticket.create",
    targetType: "ticket",
    targetId: ticket.id,
    summary: `Opened ticket “${ticket.title}”`,
  });
  revalidateTicketCaches(ticket.id);
  return serializeTicket(ticket);
}

export async function updateTicket(
  user: SessionUser,
  id: string,
  input: TicketUpdateInput,
) {
  const existing = await getTicketOrThrow(id);
  const wantsCancel = input.status === "CANCELLED";
  const wantsOpen = input.status === "OPEN";
  const wantsRespond =
    wantsOpen &&
    existing.status === "NEEDS_INFO" &&
    canRespondToTicketInfo(user.id, existing.openedById);
  const wantsRelease =
    wantsOpen &&
    existing.status === "ACKNOWLEDGING" &&
    canReleaseAcknowledging(existing, user.id, user.role);
  const wantsContent =
    input.title !== undefined ||
    input.description !== undefined ||
    input.analysisNotes !== undefined ||
    hasIntakeUpdate(input);

  if (!wantsCancel && !wantsRespond && !wantsRelease && !wantsContent) {
    throw new ServiceError("Nothing to update", 400);
  }

  if (wantsCancel) {
    if (
      !canCancelTicket(user.role, user.id, existing.openedById, existing.status)
    ) {
      throw new ServiceError("You cannot cancel this ticket", 403);
    }
    wrapTransition(existing.status, "CANCELLED");
    const ticket = await prisma.ticket.update({
      where: { id },
      data: { status: "CANCELLED", ...acknowledgingFieldsClear },
      include: ticketInclude,
    });
    await recordActivity({
      actorId: user.id,
      action: "ticket.cancel",
      targetType: "ticket",
      targetId: id,
      summary: `Cancelled ticket “${ticket.title}”`,
    });
    revalidateTicketCaches(ticket.id);
    return serializeTicket(ticket);
  }

  if (wantsRelease) {
    wrapTransition(existing.status, "OPEN");
    const ticket = await prisma.ticket.update({
      where: { id },
      data: { status: "OPEN", ...acknowledgingFieldsClear },
      include: ticketInclude,
    });
    await recordActivity({
      actorId: user.id,
      action: "ticket.release_acknowledging",
      targetType: "ticket",
      targetId: id,
      summary:
        existing.acknowledgingById !== user.id
          ? `Force-released acknowledging session on “${ticket.title}”`
          : `Released acknowledging session on “${ticket.title}”`,
    });
    revalidateTicketCaches(ticket.id);
    return serializeTicket(ticket);
  }

  if (wantsRespond) {
    wrapTransition(existing.status, "OPEN");
    const description = input.description ?? existing.description;
    const ticket = await prisma.ticket.update({
      where: { id },
      data: {
        status: "OPEN",
        description,
        ...(input.title !== undefined ? { title: input.title } : {}),
      },
      include: ticketInclude,
    });
    await recordActivity({
      actorId: user.id,
      action: "ticket.respond_info",
      targetType: "ticket",
      targetId: id,
      summary: `Responded to info request on “${ticket.title}”`,
    });
    revalidateTicketCaches(ticket.id);
    return serializeTicket(ticket);
  }

  if (wantsOpen) {
    throw new ServiceError(
      "You cannot reopen this ticket in its current state",
      403,
    );
  }

  if (canEditTicketAsAcknowledger(existing, user.id)) {
    await assertActiveUsers([input.requestById, input.recordById]);
    const ticket = await prisma.ticket.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.analysisNotes !== undefined
          ? { analysisNotes: input.analysisNotes }
          : {}),
        ...intakeFieldsFromUpdate(input, existing.affectedAudience),
      },
      include: ticketInclude,
    });
    await recordActivity({
      actorId: user.id,
      action: "ticket.update",
      targetType: "ticket",
      targetId: id,
      summary: `Updated ticket “${ticket.title}” while acknowledging`,
    });
    revalidateTicketCaches(ticket.id);
    return serializeTicket(ticket);
  }

  if (existing.openedById !== user.id) {
    throw new ServiceError("Only the opener can edit this ticket", 403);
  }
  if (existing.status !== "OPEN" && existing.status !== "NEEDS_INFO") {
    throw new ServiceError("Ticket is locked after acknowledgement", 403);
  }

  const ticket = await prisma.ticket.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
    },
    include: ticketInclude,
  });
  await recordActivity({
    actorId: user.id,
    action: "ticket.update",
    targetType: "ticket",
    targetId: id,
    summary: `Updated ticket “${ticket.title}”`,
  });
  revalidateTicketCaches(ticket.id);
  return serializeTicket(ticket);
}

export async function requestTicketInfo(
  user: SessionUser,
  id: string,
  input: TicketRequestInfoInput,
) {
  if (!canRequestTicketInfo(user.role)) {
    throw new ServiceError("You cannot request more information", 403);
  }
  const existing = await getTicketOrThrow(id);
  if (existing.status === "NEEDS_INFO") {
    // Repeat request: update the note without a no-op self-transition.
  } else {
    wrapTransition(existing.status, "NEEDS_INFO");
  }

  const ticket = await prisma.ticket.update({
    where: { id },
    data: {
      status: "NEEDS_INFO",
      infoRequestNote: input.message,
      ...acknowledgingFieldsClear,
    },
    include: ticketInclude,
  });

  if (existing.openedById !== user.id) {
    await createNotification({
      userId: existing.openedById,
      ticketId: id,
      type: "TICKET_NEEDS_INFO",
      title: "Ticket needs more information",
      body: `${user.name}: ${input.message}`,
    });
  }

  await recordActivity({
    actorId: user.id,
    action: "ticket.request_info",
    targetType: "ticket",
    targetId: id,
    summary: `Requested info on “${ticket.title}”`,
  });
  revalidateTicketCaches(ticket.id);
  return serializeTicket(ticket);
}

export async function beginAcknowledgingTicket(user: SessionUser, id: string) {
  const existing = await getTicketOrThrow(id);
  if (!canBeginAcknowledging(user.role, existing, user.id)) {
    if (
      existing.status === "ACKNOWLEDGING" &&
      existing.acknowledgingById != null &&
      existing.acknowledgingById !== user.id
    ) {
      throw new ServiceError(
        "Another user is already acknowledging this ticket",
        409,
      );
    }
    throw new ServiceError("You cannot start acknowledging this ticket", 403);
  }

  if (
    existing.status === "ACKNOWLEDGING" &&
    existing.acknowledgingById === user.id
  ) {
    return serializeTicket(existing);
  }

  wrapTransition(existing.status, "ACKNOWLEDGING");
  const now = new Date();
  const ticket = await prisma.ticket.update({
    where: { id },
    data: {
      status: "ACKNOWLEDGING",
      acknowledgingById: user.id,
      acknowledgingStartedAt: now,
    },
    include: ticketInclude,
  });

  await recordActivity({
    actorId: user.id,
    action: "ticket.begin_acknowledging",
    targetType: "ticket",
    targetId: id,
    summary: `Started acknowledging “${ticket.title}”`,
  });
  revalidateTicketCaches(ticket.id);
  return serializeTicket(ticket);
}

export async function releaseAcknowledgingTicket(
  user: SessionUser,
  id: string,
) {
  const existing = await getTicketOrThrow(id);
  if (!canReleaseAcknowledging(existing, user.id, user.role)) {
    throw new ServiceError(
      "You cannot release this acknowledging session",
      403,
    );
  }
  wrapTransition(existing.status, "OPEN");
  const ticket = await prisma.ticket.update({
    where: { id },
    data: { status: "OPEN", ...acknowledgingFieldsClear },
    include: ticketInclude,
  });
  await recordActivity({
    actorId: user.id,
    action: "ticket.release_acknowledging",
    targetType: "ticket",
    targetId: id,
    summary:
      existing.acknowledgingById !== user.id
        ? `Force-released acknowledging session on “${ticket.title}”`
        : `Released acknowledging session on “${ticket.title}”`,
  });
  revalidateTicketCaches(ticket.id);
  return serializeTicket(ticket);
}

export async function acknowledgeTicket(user: SessionUser, id: string) {
  if (!canAcknowledgeTicket(user.role)) {
    throw new ServiceError("You cannot acknowledge this ticket", 403);
  }
  const existing = await getTicketOrThrow(id);
  if (!canCompleteAcknowledging(existing, user.id)) {
    throw new ServiceError("You cannot acknowledge this ticket", 403);
  }
  if (!existing.acknowledgingStartedAt) {
    throw new ServiceError("Acknowledging session has no start time", 400);
  }

  wrapTransition(existing.status, "ACKNOWLEDGED");
  const completedAt = new Date();
  let effortMinutes: number;
  try {
    effortMinutes = acknowledgementEffortMinutes(
      existing.acknowledgingStartedAt,
      completedAt,
    );
  } catch (error) {
    wrapAckEffortError(error);
  }

  const ticket = await prisma.ticket.update({
    where: { id },
    data: {
      status: "ACKNOWLEDGED",
      acknowledgedById: user.id,
      acknowledgedAt: completedAt,
      acknowledgementEffort: effortMinutes,
      ...acknowledgingFieldsClear,
    },
    include: ticketInclude,
  });

  if (existing.openedById !== user.id) {
    await createNotification({
      userId: existing.openedById,
      ticketId: id,
      type: "TICKET_ACKNOWLEDGED",
      title: "Ticket acknowledged",
      body: `${user.name} acknowledged “${ticket.title}”`,
    });
  }

  await recordActivity({
    actorId: user.id,
    action: "ticket.acknowledge",
    targetType: "ticket",
    targetId: id,
    summary: `Acknowledged “${ticket.title}” (${effortMinutes} min)`,
  });
  revalidateTicketCaches(ticket.id);
  return serializeTicket(ticket);
}

export async function triageTicket(
  user: SessionUser,
  id: string,
  input: TicketTriageInput,
) {
  if (!canTriageTicket(user.role)) {
    throw new ServiceError("You cannot triage this ticket", 403);
  }
  const existing = await getTicketOrThrow(id);
  if (existing.status === "ACKNOWLEDGING") {
    if (!canCompleteAcknowledging(existing, user.id)) {
      throw new ServiceError("You cannot triage this ticket", 403);
    }
    if (!existing.acknowledgingStartedAt) {
      throw new ServiceError("Acknowledging session has no start time", 400);
    }
  }
  wrapTransition(existing.status, "SENT_TO_BACKLOG");
  assertProjectAcceptsWrites(existing.project);

  const completedAt = new Date();
  let acknowledgementPayload: {
    acknowledgedById: string;
    acknowledgedAt: Date;
    acknowledgementEffort: number;
  } | null = null;
  if (existing.status === "ACKNOWLEDGING" && existing.acknowledgingStartedAt) {
    try {
      acknowledgementPayload = {
        acknowledgedById: user.id,
        acknowledgedAt: completedAt,
        acknowledgementEffort: acknowledgementEffortMinutes(
          existing.acknowledgingStartedAt,
          completedAt,
        ),
      };
    } catch (error) {
      wrapAckEffortError(error);
    }
  }

  const kind = backlogKindFromTicketType(input.ticketType as TicketType);
  const mediaUrls = [
    ...new Set([
      ...ticketIntakeMediaUrls(existing),
      ...(input.mediaUrls ?? []),
    ]),
  ];
  if (input.ticketType === "INCIDENT") {
    const { requireMedia } = await getIssueCreateSettings();
    if (requireMedia && mediaUrls.length === 0) {
      throw new ServiceError("At least one media URL is required", 400);
    }
  }
  let effortEstimate: number | undefined;
  if (input.effortEstimateHours != null) {
    try {
      effortEstimate = effortHoursToMinutes(input.effortEstimateHours);
    } catch (error) {
      throw new ServiceError(
        error instanceof Error ? error.message : "Invalid effort estimate",
        400,
      );
    }
  }

  const ticket = await prisma.$transaction(async (tx) => {
    const { seq, code } = await allocateIssueCode(tx);
    const maxRank = await tx.backlogItem.aggregate({
      where: { projectId: existing.projectId },
      _max: { rank: true },
    });
    const backlogItem = await tx.backlogItem.create({
      data: {
        projectId: existing.projectId,
        kind,
        code,
        seq,
        title: existing.title,
        description: existing.description,
        rank: (maxRank._max.rank ?? 0) + 1,
        severity: input.severity,
        createdById: user.id,
        ...(mediaUrls.length > 0 ? { mediaUrls } : {}),
        ...(kind === "PBI"
          ? {
              userStory: input.userStory ?? "",
              functionalRequirements: input.functionalRequirements ?? "",
              storyPoints: input.storyPoints ?? null,
              effortEstimate: effortEstimate ?? null,
            }
          : {
              reproductionSteps: input.reproductionSteps ?? "",
              expectedResult: input.expectedResult ?? "",
              actualResult: input.actualResult ?? "",
              findings: input.findings ?? "",
              scope: input.scope ?? "OTHER",
            }),
      },
    });

    return tx.ticket.update({
      where: { id },
      data: {
        status: "SENT_TO_BACKLOG",
        ticketType: input.ticketType,
        severity: input.severity,
        analysisNotes: input.analysisNotes,
        backlogItemId: backlogItem.id,
        ...(acknowledgementPayload ?? {}),
        ...(acknowledgementPayload ? acknowledgingFieldsClear : {}),
      },
      include: ticketInclude,
    });
  });

  if (acknowledgementPayload && existing.openedById !== user.id) {
    await createNotification({
      userId: existing.openedById,
      ticketId: id,
      type: "TICKET_ACKNOWLEDGED",
      title: "Ticket acknowledged",
      body: `${user.name} acknowledged “${ticket.title}”`,
    });
  }

  if (acknowledgementPayload) {
    await recordActivity({
      actorId: user.id,
      action: "ticket.acknowledge",
      targetType: "ticket",
      targetId: id,
      summary: `Acknowledged “${ticket.title}” (${acknowledgementPayload.acknowledgementEffort} min)`,
    });
  }

  if (existing.openedById !== user.id) {
    await createNotification({
      userId: existing.openedById,
      ticketId: id,
      type: "TICKET_TRIAGED",
      title: "Ticket sent to backlog",
      body: `“${ticket.title}” is now a ${kind} (${ticket.backlogItem?.code ?? ""})`,
    });
  }

  await recordActivity({
    actorId: user.id,
    action: "ticket.triage",
    targetType: "ticket",
    targetId: id,
    summary: `Triaged “${ticket.title}” as ${kind} ${ticket.backlogItem?.code ?? ""}`,
  });
  revalidateTicketCaches(ticket.id);
  return serializeTicket(ticket);
}
