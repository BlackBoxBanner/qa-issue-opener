import { NextResponse } from "next/server";
import { canViewProjectSection } from "@/lib/project-access";
import { requireSession } from "@/lib/session";
import { ServiceError } from "@/lib/services/errors";
import {
  createBacklogItem,
  listProjectBacklog,
} from "@/lib/services/backlog";
import { getProjectAccess } from "@/lib/services/projects";
import { backlogItemCreateSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;
    const access = await getProjectAccess({ id: user.id, role: user.role }, id);
    if (!canViewProjectSection(access, "backlog")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const kindParam = searchParams.get("kind");
    const kind =
      kindParam === "PBI" || kindParam === "BUG" ? kindParam : undefined;
    const epicId = searchParams.get("epic") ?? undefined;
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
    );
    const result = await listProjectBacklog(id, {
      kind,
      planning: searchParams.get("planning") ?? undefined,
      epicId,
      release: searchParams.get("release") ?? undefined,
      page,
      status: searchParams.get("status") ?? undefined,
      severity: searchParams.get("severity") ?? undefined,
      assignee: searchParams.get("assignee") ?? undefined,
      scope: searchParams.get("scope") ?? undefined,
      q: searchParams.get("q") ?? undefined,
      sort: searchParams.get("sort") ?? undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[GET /api/projects/[id]/backlog]", error);
    return NextResponse.json(
      { error: "Failed to list backlog" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;
    await getProjectAccess({ id: user.id, role: user.role }, id);
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = backlogItemCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const item = await createBacklogItem(user, id, parsed.data);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[POST /api/projects/[id]/backlog]", error);
    return NextResponse.json(
      { error: "Failed to create backlog item" },
      { status: 500 },
    );
  }
}
