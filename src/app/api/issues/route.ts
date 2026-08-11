import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { issueCreateSchema } from "@/lib/validators";
import { notifyRole } from "@/lib/notifications";
import { getSettingBool, getSettingValue } from "@/lib/settings";
import { isIssueScope } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const user = await requireSession();
    const { searchParams } = new URL(req.url);
    const ownership = searchParams.get("scope");
    const area = searchParams.get("area");
    const status = searchParams.get("status");

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (area && isIssueScope(area)) {
      where.scope = area;
    }
    if (ownership === "mine" && user.role === "QA") {
      where.createdById = user.id;
    }
    if (ownership === "assigned" && user.role === "DEVELOPER") {
      where.assigneeId = user.id;
    }

    const issues = await prisma.issue.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true, username: true, role: true } },
        assignee: { select: { id: true, name: true, username: true, role: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ issues });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to list issues" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireSession();
    if (user.role !== "QA") {
      return NextResponse.json({ error: "Only QA can create issues" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = issueCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const requireMedia = await getSettingBool("require_media_url", false);
    if (requireMedia && parsed.data.mediaUrls.length === 0) {
      const hint = await getSettingValue(
        "default_media_hint",
        "A media URL is required",
      );
      return NextResponse.json(
        { error: `At least one media URL is required. ${hint}` },
        { status: 400 },
      );
    }

    const issue = await prisma.issue.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        mediaUrls: parsed.data.mediaUrls,
        scope: parsed.data.scope,
        createdById: user.id,
        statusHistory: {
          create: {
            toStatus: "OPEN",
            changedById: user.id,
            note: "Issue created",
          },
        },
      },
      include: {
        createdBy: { select: { id: true, name: true, username: true } },
      },
    });

    await notifyRole(
      "DEVELOPER",
      {
        issueId: issue.id,
        type: "ISSUE_CREATED",
        title: "New issue opened",
        body: `${user.name} created “${issue.title}”`,
      },
      user.id,
    );

    return NextResponse.json({ issue }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to create issue" }, { status: 500 });
  }
}
