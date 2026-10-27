import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { canViewFeatureRequests } from "@/lib/permissions";
import { featureRequestCreateSchema } from "@/lib/validators";
import {
  createFeatureRequest,
  listFeatureRequests,
} from "@/lib/services/feature-requests";
import { ServiceError } from "@/lib/services/errors";

export async function GET(req: Request) {
  try {
    const user = await requireSession();
    if (!canViewFeatureRequests(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") ?? undefined;
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
    );

    const result = await listFeatureRequests({ status, page });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json(
      { error: "Failed to list feature requests" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireSession();
    const body = await req.json();
    const parsed = featureRequestCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const featureRequest = await createFeatureRequest(user, parsed.data);
    return NextResponse.json({ featureRequest }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json(
        {
          error: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Failed to create feature request" },
      { status: 500 },
    );
  }
}
