import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { issueUpdateSchema } from "@/lib/validators";
import { canEditIssue } from "@/lib/permissions";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSession();
    const { id } = await ctx.params;

    const issue = await prisma.issue.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, username: true, role: true } },
        assignee: { select: { id: true, name: true, username: true, role: true } },
        statusHistory: {
          include: { changedBy: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        },
        messages: {
          include: { author: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!issue) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ issue });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load issue" }, { status: 500 });
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;
    const existing = await prisma.issue.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (
      !canEditIssue(user.role, existing.status, existing.createdById, user.id)
    ) {
      return NextResponse.json(
        { error: "Issue is locked after developer acknowledgment" },
        { status: 403 },
      );
    }

    const body = await req.json();
    const parsed = issueUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const issue = await prisma.issue.update({
      where: { id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
        ...(parsed.data.mediaUrls !== undefined
          ? { mediaUrls: parsed.data.mediaUrls }
          : {}),
        ...(parsed.data.scope !== undefined ? { scope: parsed.data.scope } : {}),
      },
    });

    return NextResponse.json({ issue });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to update issue" }, { status: 500 });
  }
}
