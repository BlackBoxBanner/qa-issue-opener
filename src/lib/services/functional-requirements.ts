import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { recordActivity } from "@/lib/activity-log";
import { canEditPbiRequirements, type SessionUser } from "@/lib/permissions";
import { ServiceError } from "@/lib/services/errors";
import {
  assertProjectAcceptsWrites,
  getProject,
  getProjectAccess,
} from "@/lib/services/projects";
import { getCurrentWorkspace } from "@/lib/workspace";
import type { z } from "zod";
import type {
  functionalRequirementCreateSchema,
  functionalRequirementUpdateSchema,
} from "@/lib/validators";

const userSelect = {
  id: true,
  name: true,
  username: true,
  role: true,
} as const;

const backlogSelect = {
  id: true,
  code: true,
  title: true,
  kind: true,
  status: true,
} as const;

const frInclude = {
  requestBy: { select: userSelect },
  recordBy: { select: userSelect },
  backlogItem: { select: backlogSelect },
} as const;

type CreateInput = z.infer<typeof functionalRequirementCreateSchema>;
type UpdateInput = z.infer<typeof functionalRequirementUpdateSchema>;

function formatFrCode(seq: number): string {
  return `FR-${String(seq).padStart(3, "0")}`;
}

function serializeFr<T extends { createdAt: Date; updatedAt: Date }>(row: T) {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function revalidateFrPaths(projectId: string, backlogItemId?: string | null) {
  revalidatePath(`/projects/${projectId}/requirements`);
  revalidatePath(`/projects/${projectId}/backlog`);
  if (backlogItemId) revalidatePath(`/backlog/${backlogItemId}`);
}

async function assertCanManageFr(user: SessionUser, projectId: string) {
  if (canEditPbiRequirements(user.role)) return;
  const access = await getProjectAccess(user, projectId);
  if (access && canEditPbiRequirements(access.effectiveRole)) return;
  throw new ServiceError(
    "Only PM and admin can manage functional requirements",
    403,
  );
}

async function assertPbiInProject(
  backlogItemId: string | null | undefined,
  projectId: string,
) {
  if (!backlogItemId) return;
  const item = await prisma.backlogItem.findFirst({
    where: { id: backlogItemId, projectId },
    select: { id: true },
  });
  if (!item) {
    throw new ServiceError("Backlog item not found in this project", 400);
  }
}

async function assertUserExists(userId: string | null | undefined) {
  if (!userId) return;
  const found = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!found) {
    throw new ServiceError("Selected user not found", 400);
  }
}

export async function listFunctionalRequirements(projectId: string) {
  const project = await getProject(projectId);
  const [requirements, pbis] = await Promise.all([
    prisma.functionalRequirement.findMany({
      where: { projectId: project.id },
      include: frInclude,
      orderBy: [{ seq: "asc" }],
    }),
    prisma.backlogItem.findMany({
      where: { projectId: project.id, kind: "PBI" },
      select: backlogSelect,
      orderBy: [{ rank: "asc" }, { code: "asc" }],
    }),
  ]);

  return {
    project: {
      id: project.id,
      key: project.key,
      name: project.name,
      status: project.status,
    },
    requirements: requirements.map(serializeFr),
    pbis,
  };
}

export async function listFunctionalRequirementsForBacklogItem(
  backlogItemId: string,
) {
  const rows = await prisma.functionalRequirement.findMany({
    where: { backlogItemId },
    include: {
      requestBy: { select: userSelect },
      recordBy: { select: userSelect },
    },
    orderBy: [{ seq: "asc" }],
  });
  return rows.map(serializeFr);
}

export async function createFunctionalRequirement(
  user: SessionUser,
  projectId: string,
  input: CreateInput,
) {
  await assertCanManageFr(user, projectId);
  const project = await getProject(projectId);
  assertProjectAcceptsWrites(project);
  const userIds = [
    ...new Set([input.requestById, input.recordById].filter(Boolean) as string[]),
  ];
  await Promise.all([
    assertPbiInProject(input.backlogItemId, project.id),
    userIds.length > 0
      ? prisma.user
          .count({ where: { id: { in: userIds } } })
          .then((found) => {
            if (found !== userIds.length) {
              throw new ServiceError("Selected user not found", 400);
            }
          })
      : Promise.resolve(),
  ]);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const agg = await tx.functionalRequirement.aggregate({
        where: { projectId: project.id },
        _max: { seq: true },
      });
      const seq = (agg._max.seq ?? 0) + 1;
      const funcReqId = input.funcReqId?.trim() || formatFrCode(seq);
      return tx.functionalRequirement.create({
        data: {
          projectId: project.id,
          seq,
          funcReqId,
          workItemType: input.workItemType?.trim() || "Functional Requirement",
          pageModule: input.pageModule ?? "",
          title: input.title,
          description: input.description ?? "",
          requestById: input.requestById ?? null,
          recordById: input.recordById ?? user.id,
          affectedAudience: input.affectedAudience ?? null,
          affectedAudienceOther: input.affectedAudienceOther ?? "",
          affectedReach: input.affectedReach ?? null,
          affectedEmotion: input.affectedEmotion ?? null,
          screenshotUrls: input.screenshotUrls ?? [],
          wireframeUrls: input.wireframeUrls ?? [],
          backlogItemId: input.backlogItemId ?? null,
        },
        include: frInclude,
      });
    });

    await recordActivity({
      actorId: user.id,
      action: "functional_requirement.create",
      targetType: "project",
      targetId: project.id,
      summary: `Created functional requirement ${created.funcReqId} “${created.title}”`,
    });
    revalidateFrPaths(project.id, created.backlogItemId);
    return serializeFr(created);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new ServiceError(
        "Func Req ID is already used in this project",
        409,
      );
    }
    throw error;
  }
}

export async function updateFunctionalRequirement(
  user: SessionUser,
  id: string,
  input: UpdateInput,
) {
  const workspace = await getCurrentWorkspace();
  const existing = await prisma.functionalRequirement.findFirst({
    where: { id, project: { workspaceId: workspace.id } },
    include: { project: true },
  });
  if (!existing) {
    throw new ServiceError("Functional requirement not found", 404);
  }
  await assertCanManageFr(user, existing.projectId);
  assertProjectAcceptsWrites(existing.project);
  await Promise.all([
    input.backlogItemId !== undefined
      ? assertPbiInProject(input.backlogItemId, existing.projectId)
      : Promise.resolve(),
    input.requestById !== undefined
      ? assertUserExists(input.requestById)
      : Promise.resolve(),
    input.recordById !== undefined
      ? assertUserExists(input.recordById)
      : Promise.resolve(),
  ]);

  try {
    const updated = await prisma.functionalRequirement.update({
      where: { id: existing.id },
      data: {
        ...(input.funcReqId !== undefined
          ? { funcReqId: input.funcReqId }
          : {}),
        ...(input.workItemType !== undefined
          ? { workItemType: input.workItemType }
          : {}),
        ...(input.pageModule !== undefined
          ? { pageModule: input.pageModule }
          : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.requestById !== undefined
          ? { requestById: input.requestById }
          : {}),
        ...(input.recordById !== undefined
          ? { recordById: input.recordById }
          : {}),
        ...(input.affectedAudience !== undefined
          ? { affectedAudience: input.affectedAudience }
          : {}),
        ...(input.affectedAudienceOther !== undefined
          ? { affectedAudienceOther: input.affectedAudienceOther }
          : {}),
        ...(input.affectedReach !== undefined
          ? { affectedReach: input.affectedReach }
          : {}),
        ...(input.affectedEmotion !== undefined
          ? { affectedEmotion: input.affectedEmotion }
          : {}),
        ...(input.screenshotUrls !== undefined
          ? { screenshotUrls: input.screenshotUrls }
          : {}),
        ...(input.wireframeUrls !== undefined
          ? { wireframeUrls: input.wireframeUrls }
          : {}),
        ...(input.backlogItemId !== undefined
          ? { backlogItemId: input.backlogItemId }
          : {}),
      },
      include: frInclude,
    });

    await recordActivity({
      actorId: user.id,
      action: "functional_requirement.update",
      targetType: "project",
      targetId: existing.projectId,
      summary: `Updated functional requirement ${updated.funcReqId} “${updated.title}”`,
    });
    revalidateFrPaths(existing.projectId, existing.backlogItemId);
    if (updated.backlogItemId && updated.backlogItemId !== existing.backlogItemId) {
      revalidateFrPaths(existing.projectId, updated.backlogItemId);
    }
    return serializeFr(updated);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new ServiceError(
        "Func Req ID is already used in this project",
        409,
      );
    }
    throw error;
  }
}

export async function deleteFunctionalRequirement(
  user: SessionUser,
  id: string,
) {
  const workspace = await getCurrentWorkspace();
  const existing = await prisma.functionalRequirement.findFirst({
    where: { id, project: { workspaceId: workspace.id } },
    include: { project: true },
  });
  if (!existing) {
    throw new ServiceError("Functional requirement not found", 404);
  }
  await assertCanManageFr(user, existing.projectId);
  assertProjectAcceptsWrites(existing.project);

  await prisma.functionalRequirement.delete({ where: { id: existing.id } });
  await recordActivity({
    actorId: user.id,
    action: "functional_requirement.delete",
    targetType: "project",
    targetId: existing.projectId,
    summary: `Deleted functional requirement ${existing.funcReqId} “${existing.title}”`,
  });
  revalidateFrPaths(existing.projectId, existing.backlogItemId);
}
