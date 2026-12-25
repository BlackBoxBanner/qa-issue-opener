import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { ISSUE_WRITES_GONE } from "@/lib/issue-writes";
import { getIssueDetail } from "@/lib/services/issues";
import { ServiceError } from "@/lib/services/errors";

type Ctx = { params: Promise<{ id: string }> };

function writesGone() {
  return NextResponse.json({ error: ISSUE_WRITES_GONE }, { status: 410 });
}

export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSession();
    const { id: idOrCode } = await ctx.params;
    const issue = await getIssueDetail(idOrCode);
    return NextResponse.json({ issue });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Failed to load issue" }, { status: 500 });
  }
}

export async function PATCH() {
  return writesGone();
}

export async function DELETE() {
  return writesGone();
}
