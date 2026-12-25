import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import {
  canManageTestCases,
  canViewTestCases,
  type SessionUser,
} from "@/lib/permissions";
import { revalidateTestCaseCaches } from "@/lib/revalidate-issues";
import {
  codePrefix,
  composeTestCaseCode,
  formatTestCaseNumber,
  parseStructuredTestCaseCode,
} from "@/lib/test-case-code";
import {
  TEST_CASE_PLATFORM_VALUES,
  TEST_CASE_PRIORITY_VALUES,
  TEST_CASE_STATUS_VALUES,
  type AppIssueStatus,
  type AppTestCasePlatform,
  type AppTestCasePriority,
  type AppTestCaseStatus,
} from "@/lib/types";
import { statusForLinkedIssue } from "@/lib/test-case-issue-sync";
import { normalizeTestCaseWorkLinks } from "@/lib/qa-loop";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { testCaseCreateSchema, testCaseUpdateSchema } from "@/lib/validators";
import { ServiceError } from "@/lib/services/errors";
import { assertProjectAcceptsWrites } from "@/lib/services/projects";
import { Prisma } from "@/generated/prisma/client";
import {
  getCurrentWorkspace,
  issueInWorkspaceWhere,
  testCaseInProjectWhere,
  testCaseInWorkspaceWhere,
} from "@/lib/workspace";

const PAGE_SIZE = 50;
const MAX_CODE_ALLOCATION_ATTEMPTS = 8;

type TestCaseCreateInput = z.infer<typeof testCaseCreateSchema>;
type TestCaseUpdateInput = z.infer<typeof testCaseUpdateSchema>;

const listSelect = {
  id: true,
  code: true,
  feature: true,
  page: true,
  title: true,
  suite: true,
  status: true,
  priority: true,
  platform: true,
  sortOrder: true,
  testedAt: true,
  updatedAt: true,
  createdBy: {
    select: { id: true, name: true, username: true },
  },
  issue: {
    select: { id: true, code: true, title: true },
  },
  task: {
    select: { id: true, code: true, title: true, description: true, status: true },
  },
  backlogItem: {
    select: { id: true, code: true, title: true, kind: true },
  },
} as const;

const detailSelect = {
  id: true,
  code: true,
  feature: true,
  page: true,
  title: true,
  suite: true,
  precondition: true,
  steps: true,
  expectedResult: true,
  actualResult: true,
  remarks: true,
  status: true,
  priority: true,
  platform: true,
  sortOrder: true,
  testedAt: true,
  issueId: true,
  taskId: true,
  backlogItemId: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true,
  createdBy: {
    select: { id: true, name: true, username: true, role: true },
  },
  updatedBy: {
    select: { id: true, name: true, username: true, role: true },
  },
  issue: {
    select: {
      id: true,
      code: true,
      title: true,
      status: true,
      backlogItem: { select: { projectId: true } },
    },
  },
  task: {
    select: {
      id: true,
      code: true,
      title: true,
      description: true,
      status: true,
      projectId: true,
    },
  },
  backlogItem: {
    select: { id: true, code: true, title: true, kind: true, projectId: true },
  },
} as const;

async function nextNumberForPrefix(
  feature: string,
  page: string,
  excludeId?: string,
): Promise<number> {
  const prefix = codePrefix(feature, page);
  const rows = await prisma.testCase.findMany({
    where: {
      code: { startsWith: prefix },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { code: true },
  });

  let max = 0;
  for (const row of rows) {
    const parsed = parseStructuredTestCaseCode(row.code);
    if (
      parsed &&
      parsed.feature === feature &&
      parsed.page === page &&
      parsed.number > max
    ) {
      max = parsed.number;
    }
  }
  return max + 1;
}

export async function getTestCaseCodeParts(
  user: SessionUser,
  filters?: {
    feature?: string;
    page?: string;
  },
) {
  if (!canViewTestCases(user.role)) {
    throw new ServiceError("Forbidden", 403);
  }

  const [featureRows, pageRows] = await Promise.all([
    prisma.testCase.findMany({
      where: { feature: { not: null } },
      select: { feature: true },
      distinct: ["feature"],
      orderBy: { feature: "asc" },
    }),
    prisma.testCase.findMany({
      where: {
        page: { not: null },
        ...(filters?.feature?.trim()
          ? { feature: filters.feature.trim() }
          : {}),
      },
      select: { page: true },
      distinct: ["page"],
      orderBy: { page: "asc" },
    }),
  ]);

  const feature = filters?.feature?.trim() || "";
  const page = filters?.page?.trim() || "";
  let nextNumber: string | null = null;
  let previewCode: string | null = null;

  if (/^[A-Za-z0-9]{1,40}$/.test(feature) && /^[A-Za-z0-9]{1,40}$/.test(page)) {
    const n = await nextNumberForPrefix(feature, page);
    nextNumber = formatTestCaseNumber(n);
    previewCode = composeTestCaseCode(feature, page, n);
  }

  return {
    features: featureRows
      .map((row) => row.feature)
      .filter((value): value is string => Boolean(value)),
    pages: pageRows
      .map((row) => row.page)
      .filter((value): value is string => Boolean(value)),
    nextNumber,
    previewCode,
  };
}

function parseTestedAt(
  value: string | null | undefined,
): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ServiceError("Invalid testedAt date", 400);
  }
  return date;
}

async function assertIssueExists(
  issueId: string | null | undefined,
  workspaceId: string,
): Promise<AppIssueStatus | undefined> {
  if (issueId === undefined || issueId === null) return undefined;
  const issue = await prisma.issue.findFirst({
    where: { id: issueId, ...issueInWorkspaceWhere(workspaceId) },
    select: { id: true, status: true },
  });
  if (!issue) {
    throw new ServiceError("Linked issue not found", 400);
  }
  return issue.status as AppIssueStatus;
}

async function resolveWorkLinks(
  input: {
    issueId?: string | null;
    taskId?: string | null;
    backlogItemId?: string | null;
  },
  workspaceId: string,
) {
  let taskBacklogItemId: string | null = null;
  if (input.taskId) {
    const task = await prisma.task.findFirst({
      where: { id: input.taskId, project: { workspaceId } },
      select: {
        id: true,
        backlogItemId: true,
        project: { select: { status: true } },
      },
    });
    if (!task) {
      throw new ServiceError("Linked task not found", 400);
    }
    assertProjectAcceptsWrites(task.project);
    taskBacklogItemId = task.backlogItemId;
  }
  if (input.backlogItemId === null && input.taskId) {
    throw new ServiceError(
      "Test case task must belong to the linked backlog item",
      400,
    );
  }
  if (input.backlogItemId) {
    const item = await prisma.backlogItem.findFirst({
      where: { id: input.backlogItemId, project: { workspaceId } },
      select: {
        id: true,
        project: { select: { status: true } },
      },
    });
    if (!item) {
      throw new ServiceError("Linked backlog item not found", 400);
    }
    assertProjectAcceptsWrites(item.project);
    if (taskBacklogItemId && taskBacklogItemId !== input.backlogItemId) {
      throw new ServiceError(
        "Test case task must belong to the linked backlog item",
        400,
      );
    }
  }
  const links = normalizeTestCaseWorkLinks(input, taskBacklogItemId);
  return links;
}

function revalidateWorkLinkCaches(
  taskId?: string | null,
  backlogItemId?: string | null,
) {
  if (taskId) revalidatePath(`/tasks/${taskId}`);
  if (backlogItemId) revalidatePath(`/backlog/${backlogItemId}`);
}

export async function listTestCases(filters: {
  status?: string;
  suite?: string;
  priority?: string;
  platform?: string;
  q?: string;
  page?: number;
  taskId?: string;
  backlogItemId?: string;
  projectId?: string;
}) {
  const page = Math.max(1, filters.page ?? 1);
  const skip = (page - 1) * PAGE_SIZE;

  const workspace = await getCurrentWorkspace();
  const scopeWhere: Prisma.TestCaseWhereInput = filters.projectId?.trim()
    ? testCaseInProjectWhere(filters.projectId.trim())
    : testCaseInWorkspaceWhere(workspace.id);
  const andConditions: Prisma.TestCaseWhereInput[] = [scopeWhere];
  const where: Prisma.TestCaseWhereInput = {
    AND: andConditions,
  };
  if (
    filters.status &&
    (TEST_CASE_STATUS_VALUES as readonly string[]).includes(filters.status)
  ) {
    where.status = filters.status as AppTestCaseStatus;
  }
  if (
    filters.priority &&
    (TEST_CASE_PRIORITY_VALUES as readonly string[]).includes(filters.priority)
  ) {
    where.priority = filters.priority as AppTestCasePriority;
  }
  if (
    filters.platform &&
    (TEST_CASE_PLATFORM_VALUES as readonly string[]).includes(filters.platform)
  ) {
    where.platform = filters.platform as AppTestCasePlatform;
  }
  if (filters.suite?.trim()) {
    where.suite = filters.suite.trim();
  }
  if (filters.taskId?.trim()) {
    where.taskId = filters.taskId.trim();
  }
  if (filters.backlogItemId?.trim()) {
    where.backlogItemId = filters.backlogItemId.trim();
  }
  if (filters.q?.trim()) {
    const q = filters.q.trim();
    andConditions.push({
      OR: [
        { code: { contains: q, mode: "insensitive" } },
        { title: { contains: q, mode: "insensitive" } },
        { suite: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const [rows, total, suites] = await Promise.all([
    prisma.testCase.findMany({
      where,
      select: listSelect,
      orderBy: [{ suite: "asc" }, { sortOrder: "asc" }, { code: "asc" }],
      take: PAGE_SIZE,
      skip,
    }),
    prisma.testCase.count({ where }),
    prisma.testCase.findMany({
      where: scopeWhere,
      select: { suite: true },
      distinct: ["suite"],
      orderBy: { suite: "asc" },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return {
    testCases: rows.map((row) => ({
      ...row,
      testedAt: row.testedAt?.toISOString() ?? null,
      updatedAt: row.updatedAt.toISOString(),
    })),
    total,
    page,
    totalPages,
    hasPrev: page > 1,
    hasNext: page < totalPages,
    suites: suites.map((s) => s.suite),
  };
}

export async function getTestCaseDetail(user: SessionUser, id: string) {
  if (!canViewTestCases(user.role)) {
    throw new ServiceError("Forbidden", 403);
  }

  const workspace = await getCurrentWorkspace();
  const testCase = await prisma.testCase.findFirst({
    where: { id, AND: [testCaseInWorkspaceWhere(workspace.id)] },
    select: detailSelect,
  });
  if (!testCase) {
    throw new ServiceError("Not found", 404);
  }

  const projectId =
    testCase.backlogItem?.projectId ??
    testCase.task?.projectId ??
    testCase.issue?.backlogItem?.projectId ??
    null;

  return {
    ...testCase,
    projectId,
    testedAt: testCase.testedAt?.toISOString() ?? null,
    createdAt: testCase.createdAt.toISOString(),
    updatedAt: testCase.updatedAt.toISOString(),
    canManage: canManageTestCases(user.role),
  };
}

export async function createTestCase(
  user: SessionUser,
  input: TestCaseCreateInput,
) {
  if (!canManageTestCases(user.role)) {
    throw new ServiceError("Only QA and admins can create test cases", 403);
  }

  const workspace = await getCurrentWorkspace();
  const linkedIssueStatus = await assertIssueExists(
    input.issueId ?? null,
    workspace.id,
  );
  const workLinks = await resolveWorkLinks(
    {
      issueId: input.issueId,
      taskId: input.taskId,
      backlogItemId: input.backlogItemId,
    },
    workspace.id,
  );

  const maxSort = await prisma.testCase.aggregate({
    where: { suite: input.suite },
    _max: { sortOrder: true },
  });
  const sortOrder = input.sortOrder ?? (maxSort._max.sortOrder ?? 0) + 1;

  const feature = input.feature;
  const page = input.page;
  let lastError: unknown;

  let status = input.status as AppTestCaseStatus;
  let testedAt = parseTestedAt(input.testedAt) ?? null;
  if (input.issueId && linkedIssueStatus && status === "NOT_RUN") {
    status = statusForLinkedIssue(linkedIssueStatus);
    testedAt = testedAt ?? new Date();
  }

  for (let attempt = 0; attempt < MAX_CODE_ALLOCATION_ATTEMPTS; attempt += 1) {
    const number = await nextNumberForPrefix(feature, page);
    const code = composeTestCaseCode(feature, page, number);

    try {
      const testCase = await prisma.testCase.create({
        data: {
          code,
          feature,
          page,
          title: input.title,
          suite: input.suite,
          precondition: input.precondition ?? "",
          steps: input.steps ?? "",
          expectedResult: input.expectedResult ?? "",
          actualResult: input.actualResult ?? "",
          remarks: input.remarks ?? "",
          status,
          priority: input.priority as AppTestCasePriority,
          platform: input.platform as AppTestCasePlatform,
          sortOrder,
          testedAt,
          issueId: workLinks.issueId ?? null,
          taskId: workLinks.taskId ?? null,
          backlogItemId: workLinks.backlogItemId ?? null,
          createdById: user.id,
          updatedById: user.id,
        },
        select: detailSelect,
      });

      await recordActivity({
        actorId: user.id,
        action: "test_case.create",
        targetType: "test_case",
        targetId: testCase.id,
        summary: `Created test case ${testCase.code}`,
      });

      revalidateTestCaseCaches();
      revalidateWorkLinkCaches(testCase.taskId, testCase.backlogItemId);
      return {
        ...testCase,
        testedAt: testCase.testedAt?.toISOString() ?? null,
        createdAt: testCase.createdAt.toISOString(),
        updatedAt: testCase.updatedAt.toISOString(),
      };
    } catch (error) {
      lastError = error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        continue;
      }
      throw error;
    }
  }

  if (
    lastError instanceof Prisma.PrismaClientKnownRequestError &&
    lastError.code === "P2002"
  ) {
    throw new ServiceError("A test case with this code already exists", 409);
  }
  throw lastError;
}

export async function updateTestCase(
  user: SessionUser,
  id: string,
  input: TestCaseUpdateInput,
) {
  if (!canManageTestCases(user.role)) {
    throw new ServiceError("Only QA and admins can update test cases", 403);
  }

  const workspace = await getCurrentWorkspace();
  const existing = await prisma.testCase.findFirst({
    where: { id, AND: [testCaseInWorkspaceWhere(workspace.id)] },
    select: {
      id: true,
      code: true,
      feature: true,
      page: true,
      issueId: true,
      taskId: true,
      backlogItemId: true,
      status: true,
      task: { select: { project: { select: { status: true } } } },
      backlogItem: { select: { project: { select: { status: true } } } },
    },
  });
  if (!existing) {
    throw new ServiceError("Not found", 404);
  }
  if (existing.task) {
    assertProjectAcceptsWrites(existing.task.project);
  } else if (existing.backlogItem) {
    assertProjectAcceptsWrites(existing.backlogItem.project);
  }

  const linkedIssueStatus =
    input.issueId !== undefined
      ? await assertIssueExists(input.issueId, workspace.id)
      : undefined;
  const workLinks =
    input.taskId !== undefined || input.backlogItemId !== undefined
      ? await resolveWorkLinks(
          {
            issueId: input.issueId,
            taskId: input.taskId === undefined ? existing.taskId : input.taskId,
            backlogItemId: input.backlogItemId,
          },
          workspace.id,
        )
      : null;

  const linkChanged =
    input.issueId !== undefined && input.issueId !== existing.issueId;
  const userChangedStatus =
    input.status !== undefined && input.status !== existing.status;
  let syncStatus: AppTestCaseStatus | undefined;
  if (linkChanged && input.issueId && linkedIssueStatus && !userChangedStatus) {
    syncStatus = statusForLinkedIssue(linkedIssueStatus);
  }

  const isStructuredUpdate =
    input.feature !== undefined && input.page !== undefined;

  async function applyUpdate(codeOverride?: {
    code: string;
    feature: string | null;
    page: string | null;
  }) {
    const data: Prisma.TestCaseUpdateInput = {
      updatedBy: { connect: { id: user.id } },
    };
    if (codeOverride) {
      data.code = codeOverride.code;
      data.feature = codeOverride.feature;
      data.page = codeOverride.page;
    }
    if (input.title !== undefined) data.title = input.title;
    if (input.suite !== undefined) data.suite = input.suite;
    if (input.precondition !== undefined)
      data.precondition = input.precondition;
    if (input.steps !== undefined) data.steps = input.steps;
    if (input.expectedResult !== undefined) {
      data.expectedResult = input.expectedResult;
    }
    if (input.actualResult !== undefined)
      data.actualResult = input.actualResult;
    if (input.remarks !== undefined) data.remarks = input.remarks;
    if (syncStatus !== undefined) {
      data.status = syncStatus;
      if (input.testedAt === undefined) {
        data.testedAt = new Date();
      }
    } else if (input.status !== undefined) {
      data.status = input.status as AppTestCaseStatus;
    }
    if (input.priority !== undefined) {
      data.priority = input.priority as AppTestCasePriority;
    }
    if (input.platform !== undefined) {
      data.platform = input.platform as AppTestCasePlatform;
    }
    if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;
    if (input.testedAt !== undefined) {
      data.testedAt = parseTestedAt(input.testedAt) ?? null;
    }
    if (input.issueId !== undefined) {
      data.issue =
        input.issueId === null
          ? { disconnect: true }
          : { connect: { id: input.issueId } };
    }
    if (workLinks && input.taskId !== undefined) {
      data.task =
        workLinks.taskId === null || workLinks.taskId === undefined
          ? { disconnect: true }
          : { connect: { id: workLinks.taskId } };
    }
    if (workLinks && (input.backlogItemId !== undefined || input.taskId)) {
      const backlogId = workLinks.backlogItemId;
      data.backlogItem =
        backlogId === null || backlogId === undefined
          ? { disconnect: true }
          : { connect: { id: backlogId } };
    }

    return prisma.testCase.update({
      where: { id },
      data,
      select: detailSelect,
    });
  }

  try {
    let testCase;

    if (isStructuredUpdate && input.feature && input.page) {
      const feature = input.feature;
      const page = input.page;
      const samePair = existing.feature === feature && existing.page === page;

      if (samePair) {
        testCase = await applyUpdate({
          code: existing.code,
          feature,
          page,
        });
      } else {
        let lastError: unknown;
        let updated = false;
        for (
          let attempt = 0;
          attempt < MAX_CODE_ALLOCATION_ATTEMPTS;
          attempt += 1
        ) {
          const number = await nextNumberForPrefix(feature, page, id);
          const code = composeTestCaseCode(feature, page, number);
          try {
            testCase = await applyUpdate({ code, feature, page });
            updated = true;
            break;
          } catch (error) {
            lastError = error;
            if (
              error instanceof Prisma.PrismaClientKnownRequestError &&
              error.code === "P2002"
            ) {
              continue;
            }
            throw error;
          }
        }
        if (!updated) {
          if (
            lastError instanceof Prisma.PrismaClientKnownRequestError &&
            lastError.code === "P2002"
          ) {
            throw new ServiceError(
              "A test case with this code already exists",
              409,
            );
          }
          throw lastError;
        }
      }
    } else if (input.code !== undefined) {
      const parsed = parseStructuredTestCaseCode(input.code);
      testCase = await applyUpdate({
        code: input.code,
        feature: parsed?.feature ?? null,
        page: parsed?.page ?? null,
      });
    } else {
      testCase = await applyUpdate();
    }

    if (!testCase) {
      throw new ServiceError("Failed to update test case", 500);
    }

    await recordActivity({
      actorId: user.id,
      action: "test_case.update",
      targetType: "test_case",
      targetId: testCase.id,
      summary: `Updated test case ${testCase.code}`,
    });

    revalidateTestCaseCaches();
    revalidateWorkLinkCaches(testCase.taskId, testCase.backlogItemId);
    return {
      ...testCase,
      testedAt: testCase.testedAt?.toISOString() ?? null,
      createdAt: testCase.createdAt.toISOString(),
      updatedAt: testCase.updatedAt.toISOString(),
    };
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ServiceError("A test case with this code already exists", 409);
    }
    throw error;
  }
}

export async function deleteTestCase(user: SessionUser, id: string) {
  if (!canManageTestCases(user.role)) {
    throw new ServiceError("Only QA and admins can delete test cases", 403);
  }

  const workspace = await getCurrentWorkspace();
  const existing = await prisma.testCase.findFirst({
    where: { id, AND: [testCaseInWorkspaceWhere(workspace.id)] },
    select: {
      id: true,
      code: true,
      task: { select: { project: { select: { status: true } } } },
      backlogItem: { select: { project: { select: { status: true } } } },
    },
  });
  if (!existing) {
    throw new ServiceError("Not found", 404);
  }
  if (existing.task) {
    assertProjectAcceptsWrites(existing.task.project);
  } else if (existing.backlogItem) {
    assertProjectAcceptsWrites(existing.backlogItem.project);
  }

  await prisma.testCase.delete({ where: { id } });

  await recordActivity({
    actorId: user.id,
    action: "test_case.delete",
    targetType: "test_case",
    targetId: id,
    summary: `Deleted test case ${existing.code}`,
  });

  revalidateTestCaseCaches();
  return { ok: true };
}
