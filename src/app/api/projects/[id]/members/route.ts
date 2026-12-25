import { NextResponse } from "next/server";
import { z } from "zod";
import { PROJECT_ROLE_VALUES, PROJECT_SECTIONS } from "@/lib/project-access";
import { requireSession } from "@/lib/session";
import { ServiceError } from "@/lib/services/errors";
import {
  getProjectAccess,
  listProjectMembers,
  setProjectMembers,
} from "@/lib/services/projects";

type Ctx = { params: Promise<{ id: string }> };

const projectMemberItemSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(PROJECT_ROLE_VALUES),
  customRoleName: z.string().trim().max(40).optional().default(""),
  visibleSections: z.array(z.enum(PROJECT_SECTIONS)).optional(),
});

const projectMembersSchema = z.object({
  members: z.array(projectMemberItemSchema).max(500),
});

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;
    await getProjectAccess({ id: user.id, role: user.role }, id);
    const members = await listProjectMembers(id);
    return NextResponse.json({ members });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[GET /api/projects/[id]/members]", error);
    return NextResponse.json(
      { error: "Failed to load project members" },
      { status: 500 },
    );
  }
}

export async function PUT(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = projectMembersSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const members = await setProjectMembers(user, id, parsed.data.members);
    return NextResponse.json({ members });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[PUT /api/projects/[id]/members]", error);
    return NextResponse.json(
      { error: "Failed to update project members" },
      { status: 500 },
    );
  }
}
