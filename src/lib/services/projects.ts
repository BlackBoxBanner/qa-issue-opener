import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { canManageProjects, isWorkspaceAdmin, type SessionUser } from "@/lib/permissions";
import {
  normalizeVisibleSections,
  resolveProjectAccessFromMembership,
  type ProjectAccess,
  type ProjectRole,
  type ProjectSection,
} from "@/lib/project-access";
import {
  revalidateIssueCaches,
  revalidateProjectNavCaches,
} from "@/lib/revalidate-issues";
import { ServiceError } from "@/lib/services/errors";
import {
  fetchCurrentWorkspace,
  getCurrentWorkspace,
} from "@/lib/workspace";
import { cache } from "react";
import { revalidatePath, unstable_cache } from "next/cache";

export { canManageProjects };

export type ProjectStatus = "ACTIVE" | "ARCHIVED";

export type ProjectNavEntry = {
  id: string;
  key: string;
  name: string;
  status: ProjectStatus;
  effectiveRole: ProjectAccess["effectiveRole"];
  customRoleName: string;
  visibleSections: ProjectSection[];
};

const PROJECT_KEY_RE = /^[A-Z][A-Z0-9]{0,9}$/;

export function projectAllowsWrites(status: string): boolean {
  return status === "ACTIVE";
}

export function assertProjectAcceptsWrites(project: { status: string }) {
  if (!projectAllowsWrites(project.status)) {
    throw new ServiceError(
      "Archived project does not accept new tickets or task changes",
      400,
    );
  }
}

function requireProjectManager(user: SessionUser) {
  if (!canManageProjects(user.role)) {
    throw new ServiceError("Only admin can manage projects", 403);
  }
}

/** Lightweight project + access entries for the sidebar navigation. */
export const listUserProjectNavs = cache(async function listUserProjectNavs(
  user: Pick<SessionUser, "id" | "role">,
): Promise<ProjectNavEntry[]> {
  return unstable_cache(
    async () => {
      const workspace = await fetchCurrentWorkspace();
      const isAdmin = isWorkspaceAdmin(user.role);
      const rows = await prisma.project.findMany({
        where: {
          workspaceId: workspace.id,
          ...(isAdmin ? {} : { members: { some: { userId: user.id } } }),
        },
        orderBy: [{ status: "asc" }, { name: "asc" }],
        select: {
          id: true,
          key: true,
          name: true,
          status: true,
          members: {
            where: { userId: user.id },
            take: 1,
            select: {
              role: true,
              customRoleName: true,
              visibleSections: true,
            },
          },
        },
      });

      const result: ProjectNavEntry[] = [];
      for (const row of rows) {
        const access = resolveProjectAccessFromMembership({
          userRole: user.role,
          projectId: row.id,
          membership: row.members[0] ?? null,
        });
        if (!access) continue;
        result.push({
          id: row.id,
          key: row.key,
          name: row.name,
          status: row.status as ProjectStatus,
          effectiveRole: access.effectiveRole,
          customRoleName: access.customRoleName,
          visibleSections: access.visibleSections,
        });
      }
      return result;
    },
    ["user-project-navs", user.id, user.role],
    { revalidate: 60, tags: ["project-navs", "projects"] },
  )();
});

/** Projects visible to the given user (ADMIN sees all; others see assigned only). */
export async function listProjectsForUser(user: Pick<SessionUser, "id" | "role">) {
  const workspace = await getCurrentWorkspace();
  return prisma.project.findMany({
    where: {
      workspaceId: workspace.id,
      ...(isWorkspaceAdmin(user.role)
        ? {}
        : { members: { some: { userId: user.id } } }),
    },
    orderBy: [{ status: "asc" }, { name: "asc" }],
  });
}

/** All projects in the current workspace (PMS-WS-003). */
export async function listProjects() {
  const workspace = await getCurrentWorkspace();
  return prisma.project.findMany({
    where: { workspaceId: workspace.id },
    orderBy: [{ status: "asc" }, { name: "asc" }],
  });
}

export async function listProjectsWithCounts(
  user?: Pick<SessionUser, "id" | "role">,
) {
  const workspace = await getCurrentWorkspace();
  const isAdmin = !user || isWorkspaceAdmin(user.role);
  const [projects, openTicketCounts] = await Promise.all([
    prisma.project.findMany({
      where: {
        workspaceId: workspace.id,
        ...(isAdmin ? {} : { members: { some: { userId: user.id } } }),
      },
      orderBy: [{ status: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            tickets: true,
            backlogItems: true,
            sprints: true,
            releases: true,
          },
        },
        sprints: {
          where: { state: "ACTIVE" },
          take: 1,
          select: { id: true, name: true },
        },
        ...(user
          ? {
              members: {
                where: { userId: user.id },
                take: 1,
                select: {
                  role: true,
                  customRoleName: true,
                  visibleSections: true,
                },
              },
            }
          : {}),
      },
    }),
    prisma.ticket.groupBy({
      by: ["projectId"],
      where: {
        project: { workspaceId: workspace.id },
        status: { notIn: ["SENT_TO_BACKLOG", "CANCELLED"] },
      },
      _count: { _all: true },
    }),
  ]);
  const openTicketsByProject = new Map(
    openTicketCounts.map((row) => [row.projectId, row._count._all]),
  );

  return projects.map(({ _count, sprints, ...project }) => {
    const memberRow =
      "members" in project && Array.isArray(project.members)
        ? (project.members[0] as
            | {
                role: string;
                customRoleName: string;
                visibleSections: string[];
              }
            | undefined)
        : undefined;
    const { members: _omitMembers, ...rest } = project as typeof project & {
      members?: unknown;
    };
    void _omitMembers;
    return {
      ...rest,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
      counts: {
        tickets: _count.tickets,
        openTickets: openTicketsByProject.get(project.id) ?? 0,
        backlogItems: _count.backlogItems,
        sprints: _count.sprints,
        releases: _count.releases,
      },
      activeSprint: sprints[0] ?? null,
      myMembership: memberRow
        ? {
            role: memberRow.role,
            customRoleName: memberRow.customRoleName,
            visibleSections: memberRow.visibleSections,
          }
        : null,
    };
  });
}

/** Per-request memoized project lookup so access, summary, and member queries share one fetch. */
export const getProject = cache(async function getProject(id: string) {
  const workspace = await getCurrentWorkspace();
  const project = await prisma.project.findFirst({
    where: { id, workspaceId: workspace.id },
  });
  if (!project) {
    throw new ServiceError("Project not found", 404);
  }
  return project;
});

export async function getProjectSummary(id: string) {
  const workspace = await getCurrentWorkspace();
  const [project, openTickets] = await Promise.all([
    prisma.project.findFirst({
      where: { id, workspaceId: workspace.id },
      include: {
        _count: {
          select: {
            tickets: true,
            backlogItems: true,
            sprints: true,
            releases: true,
          },
        },
        sprints: {
          where: { state: "ACTIVE" },
          take: 1,
          select: { id: true, name: true },
        },
      },
    }),
    prisma.ticket.count({
      where: {
        projectId: id,
        project: { workspaceId: workspace.id },
        status: { notIn: ["SENT_TO_BACKLOG", "CANCELLED"] },
      },
    }),
  ]);
  if (!project) {
    throw new ServiceError("Project not found", 404);
  }

  const { _count, sprints, ...rest } = project;
  return {
    ...rest,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    counts: {
      tickets: _count.tickets,
      openTickets,
      backlogItems: _count.backlogItems,
      sprints: _count.sprints,
      releases: _count.releases,
    },
    activeSprint: sprints[0] ?? null,
  };
}

export async function createProject(
  user: SessionUser,
  input: { name: string; key: string; description?: string },
) {
  requireProjectManager(user);
  const workspace = await getCurrentWorkspace();
  const name = input.name.trim();
  const key = input.key.trim().toUpperCase();
  if (name.length < 1 || name.length > 80) {
    throw new ServiceError("Project name must be 1–80 characters", 400);
  }
  if (!PROJECT_KEY_RE.test(key)) {
    throw new ServiceError(
      "Project key must be 1–10 characters: start with a letter, then letters or digits",
      400,
    );
  }
  const description = (input.description ?? "").trim();

  const existing = await prisma.project.findUnique({
    where: { workspaceId_key: { workspaceId: workspace.id, key } },
  });
  if (existing) {
    throw new ServiceError("Project key already in use", 409);
  }

  const project = await prisma.project.create({
    data: {
      workspaceId: workspace.id,
      key,
      name,
      description,
      status: "ACTIVE",
    },
  });

  await recordActivity({
    actorId: user.id,
    action: "project.create",
    targetType: "project",
    targetId: project.id,
    summary: `Created project ${project.key} “${project.name}”`,
  });
  revalidateIssueCaches();
  revalidateProjectNavCaches();
  revalidatePath(`/projects/${project.id}`);
  return project;
}

export async function updateProject(
  user: SessionUser,
  projectId: string,
  input: { name?: string; description?: string; status?: ProjectStatus },
) {
  requireProjectManager(user);
  const existing = await getProject(projectId);
  const data: {
    name?: string;
    description?: string;
    status?: ProjectStatus;
  } = {};

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (name.length < 1 || name.length > 80) {
      throw new ServiceError("Project name must be 1–80 characters", 400);
    }
    data.name = name;
  }
  if (input.description !== undefined) {
    data.description = input.description.trim();
  }
  if (input.status !== undefined) {
    data.status = input.status;
  }
  if (Object.keys(data).length === 0) {
    throw new ServiceError("Nothing to update", 400);
  }

  const project = await prisma.project.update({
    where: { id: existing.id },
    data,
  });

  await recordActivity({
    actorId: user.id,
    action:
      input.status === "ARCHIVED" && existing.status !== "ARCHIVED"
        ? "project.archive"
        : "project.update",
    targetType: "project",
    targetId: project.id,
    summary:
      input.status === "ARCHIVED" && existing.status !== "ARCHIVED"
        ? `Archived project ${project.key} “${project.name}”`
        : `Updated project ${project.key} “${project.name}”`,
  });
  revalidateIssueCaches();
  revalidateProjectNavCaches();
  revalidatePath(`/projects/${project.id}`);
  return project;
}

export async function archiveProject(user: SessionUser, projectId: string) {
  requireProjectManager(user);
  const project = await getProject(projectId);
  if (project.status === "ARCHIVED") {
    return project;
  }
  const updated = await prisma.project.update({
    where: { id: project.id },
    data: { status: "ARCHIVED" },
  });
  await recordActivity({
    actorId: user.id,
    action: "project.archive",
    targetType: "project",
    targetId: updated.id,
    summary: `Archived project ${updated.key} “${updated.name}”`,
  });
  revalidateIssueCaches();
  revalidateProjectNavCaches();
  revalidatePath(`/projects/${updated.id}`);
  return updated;
}

const getProjectAccessCached = cache(async function getProjectAccessCached(
  userId: string,
  userRole: SessionUser["role"],
  projectId: string,
): Promise<ProjectAccess> {
  const project = await getProject(projectId);
  const membership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: {
        projectId: project.id,
        userId,
      },
    },
    select: {
      role: true,
      customRoleName: true,
      visibleSections: true,
    },
  });
  const access = resolveProjectAccessFromMembership({
    userRole,
    projectId: project.id,
    membership,
  });
  if (!access) {
    throw new ServiceError("You are not a member of this project", 403);
  }
  return access;
});

export async function getProjectAccess(
  user: Pick<SessionUser, "id" | "role">,
  projectId: string,
): Promise<ProjectAccess> {
  return getProjectAccessCached(user.id, user.role, projectId);
}

export type ProjectMemberView = {
  id: string;
  username: string;
  name: string;
  role: string;
  active: boolean;
  projectRole?: string;
  customRoleName?: string;
  visibleSections?: ProjectSection[];
};

export type ProjectMemberAssignmentInput = {
  userId: string;
  role: ProjectRole;
  customRoleName?: string;
  visibleSections?: ProjectSection[];
};

export async function listProjectMembers(
  projectId: string,
): Promise<ProjectMemberView[]> {
  const project = await getProject(projectId);
  const rows = await prisma.projectMember.findMany({
    where: { projectId: project.id },
    include: {
      user: {
        select: { id: true, username: true, name: true, role: true, active: true },
      },
    },
    orderBy: [{ user: { role: "asc" } }, { user: { name: "asc" } }],
  });
  return rows.map((row) => ({
    id: row.user.id,
    username: row.user.username,
    name: row.user.name,
    role: row.user.role,
    active: row.user.active,
    projectRole: row.role,
    customRoleName: row.customRoleName,
    visibleSections: normalizeVisibleSections(row.visibleSections, row.role),
  }));
}

export async function listWorkspaceUsersForProjects(): Promise<
  ProjectMemberView[]
> {
  return prisma.user.findMany({
    where: { active: true },
    select: { id: true, username: true, name: true, role: true, active: true },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
}

export async function setProjectMembers(
  user: SessionUser,
  projectId: string,
  assignments: ProjectMemberAssignmentInput[],
): Promise<ProjectMemberView[]> {
  requireProjectManager(user);
  const project = await getProject(projectId);

  const byUserId = new Map<string, ProjectMemberAssignmentInput>();
  for (const row of assignments) {
    byUserId.set(row.userId, row);
  }
  const uniqueIds = [...byUserId.keys()];

  if (uniqueIds.length > 0) {
    const found = await prisma.user.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });
    if (found.length !== uniqueIds.length) {
      throw new ServiceError("One or more selected users were not found", 400);
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.projectMember.deleteMany({
      where: {
        projectId: project.id,
        ...(uniqueIds.length > 0 ? { userId: { notIn: uniqueIds } } : {}),
      },
    });
    await Promise.all(
      [...byUserId.values()].map((item) => {
        const customRoleName = (item.customRoleName ?? "").trim().slice(0, 40);
        const visibleSections = normalizeVisibleSections(
          item.visibleSections,
          item.role,
        );
        return tx.projectMember.upsert({
          where: {
            projectId_userId: {
              projectId: project.id,
              userId: item.userId,
            },
          },
          create: {
            projectId: project.id,
            userId: item.userId,
            role: item.role,
            customRoleName,
            visibleSections,
          },
          update: {
            role: item.role,
            customRoleName,
            visibleSections,
          },
        });
      }),
    );
  });

  await recordActivity({
    actorId: user.id,
    action: "project.update",
    targetType: "project",
    targetId: project.id,
    summary: `Updated team members for ${project.key} (${uniqueIds.length} member(s))`,
  });
  revalidateProjectNavCaches();
  revalidatePath(`/projects/${project.id}`);
  return listProjectMembers(project.id);
}
