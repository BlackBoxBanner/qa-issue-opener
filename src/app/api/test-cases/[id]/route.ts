import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { canViewTestCases } from "@/lib/permissions";
import { testCaseUpdateSchema } from "@/lib/validators";
import {
  deleteTestCase,
  getTestCaseDetail,
  updateTestCase,
} from "@/lib/services/test-cases";
import { ServiceError } from "@/lib/services/errors";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireSession();
    if (!canViewTestCases(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params;
    const testCase = await getTestCaseDetail(user, id);
    return NextResponse.json({ testCase });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Failed to load test case" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = testCaseUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const testCase = await updateTestCase(user, id, parsed.data);
    return NextResponse.json({ testCase });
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
      { error: "Failed to update test case" },
      { status: 500 },
    );
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const result = await deleteTestCase(user, id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Failed to delete test case" },
      { status: 500 },
    );
  }
}
