import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { messageSchema } from "@/lib/validators";
import { canChat } from "@/lib/permissions";
import { notifyUsers } from "@/lib/notifications";

type Ctx = { params: Promise<{ id: string }> };

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

export async function GET(req: Request, ctx: Ctx) {
  try {
    await requireSession();
    const { id } = await ctx.params;
    const { searchParams } = new URL(req.url);
    const before = searchParams.get("before");
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10) ||
          DEFAULT_LIMIT,
      ),
    );

    let beforeCreatedAt: Date | undefined;
    if (before) {
      const cursor = await prisma.message.findUnique({
        where: { id: before },
        select: { createdAt: true, issueId: true },
      });
      if (!cursor || cursor.issueId !== id) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      beforeCreatedAt = cursor.createdAt;
    }

    const rows = await prisma.message.findMany({
      where: {
        issueId: id,
        ...(beforeCreatedAt ? { createdAt: { lt: beforeCreatedAt } } : {}),
      },
      include: { author: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: limit + 1,
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const messages = [...page].reverse();

    return NextResponse.json({ messages, hasMore });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
  }
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    if (!canChat(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await ctx.params;
    const issue = await prisma.issue.findUnique({ where: { id } });
    if (!issue) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const message = await prisma.message.create({
      data: {
        issueId: id,
        authorId: user.id,
        body: parsed.data.body,
      },
      include: { author: { select: { id: true, name: true, role: true } } },
    });

    const recipients = [issue.createdById, issue.assigneeId].filter(
      (v): v is string => Boolean(v) && v !== user.id,
    );

    await notifyUsers(recipients, {
      issueId: id,
      type: "CHAT_MESSAGE",
      title: "New chat message",
      body: `${user.name}: ${parsed.data.body.slice(0, 120)}`,
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
