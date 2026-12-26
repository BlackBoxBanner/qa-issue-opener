import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { ServiceError } from "@/lib/services/errors";
import { createTicket, listTickets } from "@/lib/services/tickets";
import { ticketCreateSchema } from "@/lib/validators";

export async function GET(req: Request) {
  try {
    const user = await requireSession();
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");
    const mineParam = searchParams.get("mine");
    const mine = mineParam === "1" || mineParam === "true" || scope === "my";
    const status = searchParams.get("status") ?? undefined;
    const projectId = searchParams.get("project") ?? undefined;
    const q = searchParams.get("q") ?? undefined;
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
    );

    const result = await listTickets(user, {
      mine,
      status,
      projectId,
      q,
      page,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Failed to list tickets" },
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
    const parsed = ticketCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const ticket = await createTicket(user, parsed.data);
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Failed to create ticket" },
      { status: 500 },
    );
  }
}
