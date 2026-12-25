import { NextResponse } from "next/server";
import { canViewProjectSection } from "@/lib/project-access";
import { requireSession } from "@/lib/session";
import { ServiceError } from "@/lib/services/errors";
import { getProjectAccess } from "@/lib/services/projects";
import {
  createRelease,
  listProjectReleases,
  parseReleaseStatusFilter,
} from "@/lib/services/releases";
import { releaseCreateSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;
    const access = await getProjectAccess({ id: user.id, role: user.role }, id);
    if (!canViewProjectSection(access, "releases")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const status = parseReleaseStatusFilter(searchParams.get("status"));
    const result = await listProjectReleases(id, { status });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[GET /api/projects/[id]/releases]", error);
    return NextResponse.json(
      { error: "Failed to list releases" },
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
    const parsed = releaseCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const release = await createRelease(user, id, parsed.data);
    return NextResponse.json({ release }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[POST /api/projects/[id]/releases]", error);
    return NextResponse.json(
      { error: "Failed to create release" },
      { status: 500 },
    );
  }
}
