import type { AuthInfo } from "@modelcontextprotocol/server";
import type { ServerContext } from "@modelcontextprotocol/server";
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { verifyApiKeyToken } from "@/lib/api-keys";
import type { SessionUser } from "@/lib/permissions";
import { ServiceError } from "@/lib/services/errors";
import {
  changeIssueStatus,
  createIssue,
  getIssueDetail,
  getIssueStats,
  listIssues,
  postIssueMessage,
} from "@/lib/services/issues";
import {
  createTestCase,
  getTestCaseDetail,
  listTestCases,
} from "@/lib/services/test-cases";
import { importTestCases } from "@/lib/services/test-case-import";
import { getActiveDevelopers } from "@/lib/developers";
import {
  issueCreateSchema,
  issueStatusSchema,
  messageSchema,
  testCaseCreateSchema,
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
        title: "Create issue",
        description:
          "Create a new QA issue. Requires QA role. Includes reproduction steps, expected/actual results, scope, and media URLs.",
        inputSchema: issueCreateSchema,
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const parsed = issueCreateSchema.parse(args);
          const issue = await createIssue(user, parsed);
          return {
            ...issue,
            createdAt: issue.createdAt.toISOString(),
            updatedAt: issue.updatedAt.toISOString(),
            acknowledgedAt: issue.acknowledgedAt?.toISOString() ?? null,
          };
        }),
    );

    server.registerTool(
      "update_issue_status",
      {
        title: "Update issue status",
        description:
          "Change an issue status (and optionally assignee). Respects role-based workflow transitions.",
        inputSchema: issueStatusSchema.extend({
          issueId: z
            .string()
            .min(1)
            .describe("Issue cuid or short code (e.g. iss-0001)"),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { issueId, ...statusInput } = args;
          const parsed = issueStatusSchema.parse(statusInput);
          const issue = await changeIssueStatus(user, issueId, parsed);
          return {
            ...issue,
            createdAt: issue.createdAt.toISOString(),
            updatedAt: issue.updatedAt.toISOString(),
            acknowledgedAt: issue.acknowledgedAt?.toISOString() ?? null,
          };
        }),
    );

    server.registerTool(
      "post_message",
      {
        title: "Post message",
        description: "Post a chat message on an issue.",
        inputSchema: messageSchema.extend({
          issueId: z
            .string()
            .min(1)
            .describe("Issue cuid or short code (e.g. iss-0001)"),
        }),
      },
      async (args, ctx) =>
        runTool(async () => {
          const user = getMcpUser(ctx);
          const { issueId, ...messageInput } = args;
          const parsed = messageSchema.parse(messageInput);
          const message = await postIssueMessage(user, issueId, parsed);
          return {
            ...message,
            createdAt: message.createdAt.toISOString(),
          };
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
