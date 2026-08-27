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
import { getActiveDevelopers } from "@/lib/developers";
import {
  issueCreateSchema,
  issueStatusSchema,
  messageSchema,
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
          issueId: z.string().cuid(),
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
          issueId: z.string().cuid(),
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
          issueId: z.string().cuid(),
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
