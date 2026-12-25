import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { canViewProjectSection } from "@/lib/project-access";
import { ServiceError } from "@/lib/services/errors";
import { getProjectAccess } from "@/lib/services/projects";
import {
  createFunctionalRequirement,
  listFunctionalRequirements,
} from "@/lib/services/functional-requirements";
import { functionalRequirementCreateSchema } from "@/lib/validators";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireSession();
    const { id } = await context.params;
    const access = await getProjectAccess(user, id);
    if (!access || !canViewProjectSection(access, "backlog")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const result = await listFunctionalRequirements(id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/projects/[id]/functional-requirements]", error);
    return NextResponse.json(
      { error: "Failed to load functional requirements" },
      { status: 500 },
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireSession();
    const { id } = await context.params;
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = functionalRequirementCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const requirement = await createFunctionalRequirement(
      user,
      id,
      parsed.data,
    );
    return NextResponse.json({ requirement }, { status: 201 });
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[POST /api/projects/[id]/functional-requirements]", error);
    return NextResponse.json(
      { error: "Failed to create functional requirement" },
      { status: 500 },
    );
  }
}
