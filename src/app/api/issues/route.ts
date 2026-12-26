import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { issueCreateSchema } from "@/lib/validators";
import { createIssue, listIssues } from "@/lib/services/issues";
import { ServiceError } from "@/lib/services/errors";

export async function GET(req: Request) {
  try {
    const user = await requireSession();
    const { searchParams } = new URL(req.url);
    const ownership = searchParams.get("scope");
    const area = searchParams.get("area");
    const status = searchParams.get("status");
    const q = searchParams.get("q");
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
    );

    const result = await listIssues(user, {
      scope: ownership ?? undefined,
      status: status ?? undefined,
      area: area ?? undefined,
      q: q ?? undefined,
      page,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json(
      { error: "Failed to list issues" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireSession();
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = issueCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const issue = await createIssue(user, parsed.data);
    return NextResponse.json({ issue }, { status: 201 });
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
      { error: "Failed to create issue" },
      { status: 500 },
    );
  }
}
