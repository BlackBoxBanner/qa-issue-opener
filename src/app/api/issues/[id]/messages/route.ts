import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { messageSchema } from "@/lib/validators";
import { listIssueMessages, postIssueMessage } from "@/lib/services/issues";
import { ServiceError } from "@/lib/services/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    await requireSession();
    const { id: idOrCode } = await ctx.params;
    const { searchParams } = new URL(req.url);
    const result = await listIssueMessages(idOrCode, {
      before: searchParams.get("before"),
      limit: Number.parseInt(searchParams.get("limit") ?? "50", 10) || 50,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Failed to load messages" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const message = await postIssueMessage(user, id, parsed.data);
    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 },
    );
  }
}
