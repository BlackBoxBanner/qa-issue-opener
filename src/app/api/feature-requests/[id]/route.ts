import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { canViewFeatureRequests } from "@/lib/permissions";
import { featureRequestActionSchema } from "@/lib/validators";
import {
  applyFeatureRequestAction,
  getFeatureRequestDetail,
} from "@/lib/services/feature-requests";
import { ServiceError } from "@/lib/services/errors";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireSession();
    if (!canViewFeatureRequests(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params;
    const featureRequest = await getFeatureRequestDetail(user, id);
    return NextResponse.json({ featureRequest });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Failed to load feature request" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const body = await req.json();
    const parsed = featureRequestActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const featureRequest = await applyFeatureRequestAction(
      user,
      id,
      parsed.data,
    );
    return NextResponse.json({ featureRequest });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Failed to update feature request" },
      { status: 500 },
    );
  }
}
