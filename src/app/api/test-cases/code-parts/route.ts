import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { canViewTestCases } from "@/lib/permissions";
import { getTestCaseCodeParts } from "@/lib/services/test-cases";
import { ServiceError } from "@/lib/services/errors";

export async function GET(req: Request) {
  try {
    const user = await requireSession();
    if (!canViewTestCases(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const feature = searchParams.get("feature") ?? undefined;
    const page = searchParams.get("page") ?? undefined;
    const result = await getTestCaseCodeParts(user, { feature, page });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Failed to load code parts" },
      { status: 500 },
    );
  }
}
