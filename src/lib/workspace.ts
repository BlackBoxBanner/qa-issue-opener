import { prisma } from "@/lib/db";

/** Stable ids used by the Phase 1 migration and seed (single-workspace v1). */
export const DEFAULT_WORKSPACE_ID = "ws_default";
export const DEFAULT_PROJECT_ID = "prj_default";
export const DEFAULT_PROJECT_KEY = "DEFAULT";
export const DEFAULT_WORKSPACE_NAME = "QA Issue Opener";
export const DEFAULT_PROJECT_NAME = "Default";

export type WorkspaceRow = {
  id: string;
  name: string;
};

/**
 * v1 has no workspace switcher (PMS-WS-005). Always the earliest seeded row.
 */
export function selectCurrentWorkspace<T extends WorkspaceRow>(
  workspaces: T[],
): T {
  if (workspaces.length === 0) {
    throw new Error("Workspace is not seeded. Run npm run db:seed.");
  }
  return workspaces[0]!;
}

/** Prefer org_name setting when set; otherwise Workspace.name (PMS-WS-004). */
export function workspaceDisplayName(
  workspace: Pick<WorkspaceRow, "name">,
  orgName?: string | null,
): string {
  const trimmed = orgName?.trim();
  return trimmed || workspace.name;
}

export async function getCurrentWorkspace() {
  const workspaces = await prisma.workspace.findMany({
    orderBy: { createdAt: "asc" },
    take: 1,
  });
  return selectCurrentWorkspace(workspaces);
}

export async function getDefaultProject() {
  const workspace = await getCurrentWorkspace();
  const byId = await prisma.project.findUnique({
    where: { id: DEFAULT_PROJECT_ID },
  });
  if (byId && byId.workspaceId === workspace.id) {
    return byId;
  }
  const byKey = await prisma.project.findUnique({
    where: {
      workspaceId_key: { workspaceId: workspace.id, key: DEFAULT_PROJECT_KEY },
    },
  });
  if (!byKey) {
    throw new Error("Default project is not seeded. Run npm run db:seed.");
  }
  return byKey;
}

/** Nested Prisma filter: entity.project.workspaceId (PMS-WS-003). */
export function workspaceProjectWhere(workspaceId: string) {
  return { project: { workspaceId } };
}

/**
 * Issue rows migrated to BacklogItem. Optional 1-1 filters must use `is`
 * (Prisma XOR) or the query throws at runtime.
 */
export function issueInWorkspaceWhere(workspaceId: string) {
  return { backlogItem: { is: { project: { workspaceId } } } };
}

/**
 * Test cases are not first-class workspace rows. Linked cases must match the
 * current workspace; unlinked cases stay visible in single-workspace v1.
 */
export function testCaseInWorkspaceWhere(workspaceId: string) {
  return {
    OR: [
      { backlogItem: { is: { project: { workspaceId } } } },
      { task: { is: { project: { workspaceId } } } },
      {
        issue: {
          is: { backlogItem: { is: { project: { workspaceId } } } },
        },
      },
      { backlogItemId: null, taskId: null, issueId: null },
    ],
  };
}

/**
 * Scope test cases to a specific project via their linked BacklogItem, Task,
 * or legacy Issue -> BacklogItem.
 */
export function testCaseInProjectWhere(projectId: string) {
  return {
    OR: [
      { backlogItem: { is: { projectId } } },
      { task: { is: { projectId } } },
      {
        issue: {
          is: { backlogItem: { is: { projectId } } },
        },
      },
    ],
  };
}
