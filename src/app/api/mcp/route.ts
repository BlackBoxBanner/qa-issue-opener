import type { AuthInfo } from "@modelcontextprotocol/server";
import type { ServerContext } from "@modelcontextprotocol/server";
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { verifyApiKeyToken } from "@/lib/api-keys";
import type { SessionUser } from "@/lib/permissions";
import { ServiceError } from "@/lib/services/errors";
import {
  getIssueDetail,
  getIssueStats,
  listIssues,
} from "@/lib/services/issues";
import {
  createBacklogItem,
  getBacklogItem,
  listProjectBacklog,
  updateBacklogItem,
} from "@/lib/services/backlog";
import {
  createProject,
  listProjectsWithCounts,
} from "@/lib/services/projects";
import {
  assignBacklogItems,
  closeSprint,
  createSprint,
  listProjectSprints,
  startSprint,
} from "@/lib/services/sprints";
import {
  assignReleaseWork,
  createRelease,
  listProjectReleases,
} from "@/lib/services/releases";
import {
  beginAcknowledgingTicket,
  createTicket,
  getTicket,
  listTickets,
  acknowledgeTicket,
  requestTicketInfo,
  triageTicket,
} from "@/lib/services/tickets";
import {
  getTask,
  handoffTaskToQa,
  listTasks,
  pullBacklogItem,
  recordTaskQaResult,
  changeTaskStatus,
} from "@/lib/services/tasks";
import {
  postThreadMessage,
  resolveBacklogThread,
  resolveIssueThread,
  resolveTaskThread,
} from "@/lib/services/chat";
import {
  createTestCase,
  getTestCaseDetail,
  listTestCases,
} from "@/lib/services/test-cases";
import { importTestCases } from "@/lib/services/test-case-import";
import { getActiveDevelopers } from "@/lib/developers";
import { resolveBacklogItemId } from "@/lib/resolve-issue-id";
import { getDefaultProject } from "@/lib/workspace";
import {
  backlogItemCreateSchema,
  issueCreateSchema,
  issueStatusSchema,
  messageSchema,
  projectCreateSchema,
  releaseAssignSchema,
  releaseCreateSchema,
  sprintCloseSchema,
  sprintCreateSchema,
  sprintItemsSchema,
  testCaseCreateSchema,
  ticketCreateSchema,
  ticketRequestInfoSchema,
  ticketTriageSchema,
  taskQaHandoffSchema,
  taskQaResultSchema,
  taskStatusSchema,
} from "@/lib/validators";

function getMcpUser(ctx: ServerContext): SessionUser {
  const user = ctx.http?.authInfo?.extra?.user as SessionUser | undefined;
  if (!user) {
    throw new ServiceError("Unauthorized", 401);
  }
  return user;
}

function jsonText(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function toolError(message: string) {
  return {
    content: [{ type: "text" as const, text: message }],
    isError: true,
  };
}

async function runTool<T>(fn: () => Promise<T>) {
  try {
    const result = await fn();
    return jsonText(result);
  } catch (error) {
    if (error instanceof ServiceError) {
      return toolError(error.message);
    }
    throw error;
  }
}

const mcpHandler = createMcpHandler(
  (server) => {
    server.registerTool(
      "list_issues",
      {
        title: "List issues",
        description:
          "List QA issues with optional filters by status, area (scope), ownership, and page.",
        inputSchema: z.object({
          status: z
            .enum([
              "OPEN",
              "IN_PROGRESS",
              "DEPLOY_PENDING",
              "READY_TO_SHIP",
              "SENT_BACK_TO_QA",
              "RESOLVED",
              "CLOSED",
              "REOPENED",
            ])
            .optional(),
          area: z
            .enum(["BACKEND", "STOREFRONT", "VENDOR", "ADMIN", "OTHER"])
            .optional(),
          ownership: z.enum(["mine", "assigned", "needs"]).optional(),
          page: z.number().int().min(1).optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return listIssues(user, {
            status: args.status,
            area: args.area,
            scope: args.ownership,
            page: args.page,
          });
        }),
    );

    server.registerTool(
      "get_issue",
      {
        title: "Get issue",
        description:
          "Get full issue details including status history and recent chat messages.",
        inputSchema: z.object({
          issueId: z
            .string()
            .min(1)
            .describe("Issue cuid or short code (e.g. iss-0001)"),
        }),
      },
      async ({ issueId }, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          return getIssueDetail(issueId);
        }),
    );

    server.registerTool(
      "create_issue",
      {
        title: "Create issue (deprecated)",
        description:
          "Deprecated. Opens a ticket instead (same as create_ticket). Prefer create_ticket.",
        inputSchema: issueCreateSchema,
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const parsed = issueCreateSchema.parse(args);
          const description = [
            parsed.reproductionSteps,
            `Expected: ${parsed.expectedResult}`,
            `Actual: ${parsed.actualResult}`,
          ].join("\n\n");
          return createTicket(user, {
            title: parsed.title,
            description,
            requestById: user.id,
            recordById: user.id,
            affectedAudience: "OTHER",
            affectedAudienceOther: "Reported via legacy create_issue MCP tool",
            affectedReach: "ONE_PERSON_OR_STORE",
            affectedEmotion: "CALM",
            screenshotUrls: [],
            wireframeUrls: [],
            videoUrls: parsed.mediaUrls,
            issueNotes: "",
          });
        }),
    );

    server.registerTool(
      "update_issue_status",
      {
        title: "Update issue status (deprecated)",
        description:
          "Deprecated. Updates the matching backlog item status. Prefer update_backlog_item.",
        inputSchema: issueStatusSchema.extend({
          issueId: z
            .string()
            .min(1)
            .describe("Issue or backlog cuid or short code (e.g. iss-0001)"),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { issueId, ...statusInput } = args;
          const parsed = issueStatusSchema.parse(statusInput);
          const backlogId = await resolveBacklogItemId(issueId);
          if (!backlogId) {
            throw new ServiceError("Not found", 404);
          }
          return updateBacklogItem(user, backlogId, { status: parsed.status });
        }),
    );

    server.registerTool(
      "post_message",
      {
        title: "Post message",
        description:
          "Post a chat message on a backlog item, task, or legacy issue thread.",
        inputSchema: messageSchema.extend({
          issueId: z
            .string()
            .min(1)
            .describe("Issue or backlog cuid or short code")
            .optional(),
          backlogItemId: z.string().min(1).optional(),
          taskId: z.string().min(1).optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { issueId, backlogItemId, taskId, ...messageInput } = args;
          const parsed = messageSchema.parse(messageInput);
          const thread = taskId
            ? await resolveTaskThread(taskId)
            : backlogItemId
              ? await resolveBacklogThread(backlogItemId)
              : issueId
                ? await resolveIssueThread(issueId)
                : null;
          if (!thread) {
            throw new ServiceError(
              "Provide issueId, backlogItemId, or taskId",
              400,
            );
          }
          return postThreadMessage(user, thread, parsed.body);
        }),
    );

    server.registerTool(
      "list_developers",
      {
        title: "List developers",
        description: "List active developers and admins for issue assignment.",
        inputSchema: z.object({}),
      },
      async (_args, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          const developers = await getActiveDevelopers();
          return { developers };
        }),
    );

    server.registerTool(
      "get_stats",
      {
        title: "Get stats",
        description:
          "Get dashboard stats: totals by status, assigned/created counts, and recent issues.",
        inputSchema: z.object({}),
      },
      async (_args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return getIssueStats(user);
        }),
    );

    server.registerTool(
      "list_tickets",
      {
        title: "List tickets",
        description:
          "List intake tickets. Filter by mine, status, and project. Effort is hours on acknowledgement.",
        inputSchema: z.object({
          mine: z.boolean().optional(),
          status: z.string().optional(),
          projectId: z.string().optional(),
          page: z.number().int().min(1).optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return listTickets(user, args);
        }),
    );

    server.registerTool(
      "get_ticket",
      {
        title: "Get ticket",
        description: "Get a ticket including acknowledgement effort hours.",
        inputSchema: z.object({ ticketId: z.string().min(1) }),
      },
      async ({ ticketId }, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          return getTicket(ticketId);
        }),
    );

    server.registerTool(
      "create_ticket",
      {
        title: "Create ticket",
        description:
          "Open a ticket (intake). Any authenticated role. Use triage_ticket after acknowledgement.",
        inputSchema: ticketCreateSchema,
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return createTicket(user, ticketCreateSchema.parse(args));
        }),
    );

    server.registerTool(
      "begin_acknowledging_ticket",
      {
        title: "Begin acknowledging ticket",
        description:
          "Start an acknowledging session (timed effort). Any authenticated role. Edit the ticket, then acknowledge_ticket.",
        inputSchema: z.object({ ticketId: z.string().min(1) }),
      },
      async ({ ticketId }, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return beginAcknowledgingTicket(user, ticketId);
        }),
    );

    server.registerTool(
      "acknowledge_ticket",
      {
        title: "Acknowledge ticket",
        description:
          "Complete acknowledging: sets ACKNOWLEDGED and records effort from session duration. Any authenticated role.",
        inputSchema: z.object({ ticketId: z.string().min(1) }),
      },
      async ({ ticketId }, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return acknowledgeTicket(user, ticketId);
        }),
    );

    server.registerTool(
      "triage_ticket",
      {
        title: "Triage ticket",
        description:
          "Classify type and severity, create a PBI or BUG backlog item, record effort estimate hours. Any authenticated role.",
        inputSchema: ticketTriageSchema.extend({
          ticketId: z.string().min(1),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { ticketId, ...rest } = args;
          return triageTicket(user, ticketId, ticketTriageSchema.parse(rest));
        }),
    );

    server.registerTool(
      "list_backlog_items",
      {
        title: "List backlog items",
        description:
          "List master backlog (sprintId null) for a project. Defaults to the workspace default project.",
        inputSchema: z.object({
          projectId: z.string().optional(),
          kind: z.enum(["PBI", "BUG"]).optional(),
          page: z.number().int().min(1).optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          const projectId = args.projectId ?? (await getDefaultProject()).id;
          return listProjectBacklog(projectId, {
            kind: args.kind,
            page: args.page,
          });
        }),
    );

    server.registerTool(
      "get_backlog_item",
      {
        title: "Get backlog item",
        description:
          "Get a PBI or BUG by cuid or short code. Includes effort estimate hours.",
        inputSchema: z.object({
          backlogItemId: z
            .string()
            .min(1)
            .describe("Backlog cuid or code (e.g. iss-0001)"),
        }),
      },
      async ({ backlogItemId }, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          return getBacklogItem(backlogItemId);
        }),
    );

    server.registerTool(
      "update_backlog_item",
      {
        title: "Update backlog item",
        description: "Patch PBI/BUG fields, rank, sprint, or incident status.",
        inputSchema: z.object({
          backlogItemId: z.string().min(1),
          status: issueStatusSchema.shape.status.optional(),
          title: z.string().min(3).max(160).optional(),
          userStory: z.string().optional(),
          functionalRequirements: z.string().optional(),
          storyPoints: z
            .union([
              z.literal(1),
              z.literal(2),
              z.literal(3),
              z.literal(5),
              z.literal(8),
              z.literal(13),
            ])
            .optional(),
          effortEstimateHours: z.number().positive().max(168).optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { backlogItemId, ...patch } = args;
          return updateBacklogItem(user, backlogItemId, patch);
        }),
    );

    server.registerTool(
      "list_tasks",
      {
        title: "List tasks",
        description:
          "List tasks for a project or sprint. Includes developer and QA effort hours.",
        inputSchema: z.object({
          projectId: z.string().optional(),
          sprintId: z.string().optional(),
          status: z
            .enum([
              "TODO",
              "IN_PROGRESS",
              "IN_QA",
              "FAILED_QA",
              "DONE",
              "CANCELLED",
            ])
            .optional(),
          kind: z.enum(["PBI", "BUG"]).optional(),
          ownerId: z.string().optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          const projectId =
            args.projectId ??
            (args.sprintId ? undefined : (await getDefaultProject()).id);
          return listTasks({ ...args, projectId });
        }),
    );

    server.registerTool(
      "get_task",
      {
        title: "Get task",
        description:
          "Get a task including developerEffortHours and qaEffortHours.",
        inputSchema: z.object({ taskId: z.string().min(1) }),
      },
      async ({ taskId }, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          return getTask(taskId);
        }),
    );

    server.registerTool(
      "pull_backlog_item",
      {
        title: "Pull backlog item",
        description:
          "Developer/admin pull of an active-sprint item creates or reopens a task.",
        inputSchema: z.object({ backlogItemId: z.string().min(1) }),
      },
      async ({ backlogItemId }, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return pullBacklogItem(user, backlogItemId);
        }),
    );

    server.registerTool(
      "update_task_status",
      {
        title: "Update task status",
        description:
          "Move a task between TODO, IN_PROGRESS, IN_QA, and related statuses.",
        inputSchema: taskStatusSchema.extend({
          taskId: z.string().min(1),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { taskId, ...rest } = args;
          const parsed = taskStatusSchema.parse(rest);
          const { status, ...statusRest } = parsed;
          return changeTaskStatus(user, taskId, status, statusRest);
        }),
    );

    server.registerTool(
      "list_test_cases",
      {
        title: "List test cases",
        description:
          "List test cases with optional filters by status, suite, priority, platform, search query, and page.",
        inputSchema: z.object({
          status: z
            .enum(["NOT_RUN", "PASS", "WARNING", "FAIL", "SKIP", "BLOCKED"])
            .optional(),
          suite: z.string().optional(),
          priority: z.enum(["HIGH", "MEDIUM", "LOW"]).optional(),
          platform: z.enum(["ALL", "DESKTOP", "MOBILE"]).optional(),
          q: z.string().optional(),
          page: z.number().int().min(1).optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          return listTestCases({
            status: args.status,
            suite: args.suite,
            priority: args.priority,
            platform: args.platform,
            q: args.q,
            page: args.page,
          });
        }),
    );

    server.registerTool(
      "get_test_case",
      {
        title: "Get test case",
        description: "Get full details for a single test case by id.",
        inputSchema: z.object({
          testCaseId: z.string().cuid(),
        }),
      },
      async ({ testCaseId }, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return getTestCaseDetail(user, testCaseId);
        }),
    );

    server.registerTool(
      "create_test_case",
      {
        title: "Create test case",
        description:
          "Create a single test case. Requires QA or ADMIN. Code is auto-assigned as Feature-Page-NN from feature + page.",
        inputSchema: testCaseCreateSchema,
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const parsed = testCaseCreateSchema.parse(args);
          return createTestCase(user, parsed);
        }),
    );

    server.registerTool(
      "list_projects",
      {
        title: "List projects",
        description:
          "List workspace projects with summary counts and active sprint info.",
        inputSchema: z.object({}),
      },
      async (_args, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          const projects = await listProjectsWithCounts();
          return { projects };
        }),
    );

    server.registerTool(
      "create_project",
      {
        title: "Create project",
        description: "Create a new workspace project. Requires PM or ADMIN.",
        inputSchema: projectCreateSchema,
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return createProject(user, projectCreateSchema.parse(args));
        }),
    );

    server.registerTool(
      "list_sprints",
      {
        title: "List sprints",
        description:
          "List sprints for a project. Defaults to the workspace default project.",
        inputSchema: z.object({
          projectId: z.string().optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          const projectId = args.projectId ?? (await getDefaultProject()).id;
          return listProjectSprints(projectId, {});
        }),
    );

    server.registerTool(
      "create_sprint",
      {
        title: "Create sprint",
        description: "Create a planned sprint for a project. Requires PM or ADMIN.",
        inputSchema: sprintCreateSchema.extend({
          projectId: z.string().optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { projectId: rawProjectId, ...rest } = args;
          const projectId = rawProjectId ?? (await getDefaultProject()).id;
          return createSprint(user, projectId, sprintCreateSchema.parse(rest));
        }),
    );

    server.registerTool(
      "start_sprint",
      {
        title: "Start sprint",
        description: "Start a planned sprint. Requires PM or ADMIN.",
        inputSchema: z.object({
          sprintId: z.string().min(1),
        }),
      },
      async ({ sprintId }, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return startSprint(user, sprintId);
        }),
    );

    server.registerTool(
      "close_sprint",
      {
        title: "Close sprint",
        description:
          "Close an active sprint and move unfinished items to backlog or another planned sprint. Requires PM or ADMIN.",
        inputSchema: sprintCloseSchema.extend({
          sprintId: z.string().min(1),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { sprintId, ...rest } = args;
          return closeSprint(user, sprintId, sprintCloseSchema.parse(rest));
        }),
    );

    server.registerTool(
      "assign_sprint_items",
      {
        title: "Assign sprint items",
        description: "Assign backlog items to a sprint. Requires PM or ADMIN.",
        inputSchema: sprintItemsSchema.extend({
          sprintId: z.string().min(1),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { sprintId, ...rest } = args;
          return assignBacklogItems(
            user,
            sprintId,
            sprintItemsSchema.parse(rest).itemIds,
          );
        }),
    );

    server.registerTool(
      "create_backlog_item",
      {
        title: "Create backlog item",
        description:
          "Create a PBI or BUG directly in a project's backlog. PM/ADMIN can create PBI or BUG; QA can create BUG.",
        inputSchema: backlogItemCreateSchema.extend({
          projectId: z.string().optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { projectId: rawProjectId, ...rest } = args;
          const projectId = rawProjectId ?? (await getDefaultProject()).id;
          return createBacklogItem(
            user,
            projectId,
            backlogItemCreateSchema.parse(rest),
          );
        }),
    );

    server.registerTool(
      "request_ticket_info",
      {
        title: "Request ticket info",
        description:
          "Move a ticket to NEEDS_INFO with a question for the opener.",
        inputSchema: ticketRequestInfoSchema.extend({
          ticketId: z.string().min(1),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { ticketId, ...rest } = args;
          return requestTicketInfo(
            user,
            ticketId,
            ticketRequestInfoSchema.parse(rest),
          );
        }),
    );

    server.registerTool(
      "qa_handoff_task",
      {
        title: "QA handoff task",
        description:
          "Hand a DEV task off to QA with developer effort hours/minutes.",
        inputSchema: taskQaHandoffSchema.extend({
          taskId: z.string().min(1),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { taskId, ...rest } = args;
          return handoffTaskToQa(user, taskId, taskQaHandoffSchema.parse(rest));
        }),
    );

    server.registerTool(
      "qa_result_task",
      {
        title: "Record QA result on task",
        description:
          "Record QA pass (DONE) or fail (FAILED_QA) with QA effort and optional note. Requires QA or ADMIN.",
        inputSchema: z.object({
          taskId: z.string().min(1),
          result: z.enum(["PASS", "FAIL"]),
          qaEffortHours: z.number().positive().max(168),
          note: z.string().max(4000).optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { taskId, ...rest } = args;
          return recordTaskQaResult(
            user,
            taskId,
            taskQaResultSchema.parse(rest),
          );
        }),
    );

    server.registerTool(
      "list_releases",
      {
        title: "List releases",
        description:
          "List releases for a project. Defaults to the workspace default project.",
        inputSchema: z.object({
          projectId: z.string().optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          getMcpUser(ctx);
          const projectId = args.projectId ?? (await getDefaultProject()).id;
          return listProjectReleases(projectId, {});
        }),
    );

    server.registerTool(
      "create_release",
      {
        title: "Create release",
        description: "Create a planned release for a project. Requires PM or ADMIN.",
        inputSchema: releaseCreateSchema.extend({
          projectId: z.string().optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { projectId: rawProjectId, ...rest } = args;
          const projectId = rawProjectId ?? (await getDefaultProject()).id;
          return createRelease(
            user,
            projectId,
            releaseCreateSchema.parse(rest),
          );
        }),
    );

    server.registerTool(
      "assign_release",
      {
        title: "Assign work to release",
        description:
          "Assign done tasks or backlog items to a release. Requires PM or ADMIN.",
        inputSchema: z.object({
          releaseId: z.string().min(1),
          taskIds: z.array(z.string().min(1)).optional(),
          backlogItemIds: z.array(z.string().min(1)).optional(),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { releaseId, ...rest } = args;
          return assignReleaseWork(
            user,
            releaseId,
            releaseAssignSchema.parse(rest),
          );
        }),
    );

    server.registerTool(
      "import_test_cases",
      {
        title: "Import test cases from CSV",
        description: `Import test cases from Home Store–style CSV text. Requires QA or ADMIN.

CSV columns (header row may repeat after section titles):
Test Case ID, Test Case Name, Pre-Condition, Test Case Description, Expected Result, Actual Result, Remarks, Status Check, Edit priority, QA Test Date

Test Case ID must be Feature-Page-NN (e.g. Ads-Home-01). Status Check maps Pass→PASS, Warning→WARNING, Fail→FAIL, ไม่ต้องเทส→SKIP, test ต่อไม่ได้→BLOCKED, empty→NOT_RUN. QA Test Date is d/m/yyyy. Existing codes are skipped (create-only).

Returns { created, skipped, failed, errors }.`,
        inputSchema: z.object({
          csv: z.string().min(1).describe("Full CSV file contents"),
        }),
      },
      async ({ csv }, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          return importTestCases(user, csv);
        }),
    );
  },
  {
    serverInfo: {
      name: "qa-issue-opener",
      version: "1.0.0",
    },
  },
);

function unauthorized(message: string) {
  // Plain JSON 401 — no OAuth WWW-Authenticate challenge. Cursor treats OAuth
  // discovery responses as a signal to ignore configured Authorization headers.
  return new Response(JSON.stringify({ error: "unauthorized", message }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

function parseBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.get("Authorization");
  const [type, token] = authHeader?.split(" ") ?? [];
  return type?.toLowerCase() === "bearer" && token ? token : undefined;
}

async function handler(req: Request): Promise<Response> {
  const bearerToken = parseBearerToken(req);
  if (!bearerToken) {
    return unauthorized("Missing Bearer token in Authorization header");
  }

  const user = await verifyApiKeyToken(bearerToken);
  if (!user) {
    return unauthorized("Invalid or revoked API key");
  }

  const authInfo: AuthInfo = {
    token: bearerToken,
    clientId: user.id,
    scopes: [],
    extra: { user },
  };

  req.auth = authInfo;
  return mcpHandler(req);
}

export { handler as GET, handler as POST, handler as DELETE };
