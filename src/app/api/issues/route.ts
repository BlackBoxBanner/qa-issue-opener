import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { issueCreateSchema } from "@/lib/validators";
import { notifyRole } from "@/lib/notifications";
import { getSettingBool, getSettingValue } from "@/lib/settings";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { isIssueScope } from "@/lib/types";

const PAGE_SIZE = 50;

export async function GET(req: Request) {
  try {
    const user = await requireSession();
    const { searchParams } = new URL(req.url);
    const ownership = searchParams.get("scope");
    const area = searchParams.get("area");
    const status = searchParams.get("status");
    const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
    const skip = (page - 1) * PAGE_SIZE;

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (area && isIssueScope(area)) {
      where.scope = area;
    }
    if (ownership === "mine" && (user.role === "QA" || user.role === "ADMIN")) {
      where.createdById = user.id;
    }
    if (
      ownership === "assigned" &&
      (user.role === "DEVELOPER" || user.role === "ADMIN")
    ) {
      where.assigneeId = user.id;
    }

    const [issues, total] = await Promise.all([
      prisma.issue.findMany({
        where,
        select: {
          id: true,
          title: true,
          description: true,
          scope: true,
          severity: true,
          status: true,
          updatedAt: true,
          createdAt: true,
          createdBy: {
            select: { id: true, name: true, username: true, role: true },
          },
          assignee: {
            select: { id: true, name: true, username: true, role: true },
          },
          _count: { select: { messages: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: PAGE_SIZE,
        skip,
      }),
      prisma.issue.count({ where }),
    ]);

    return NextResponse.json({
      issues,
      page,
      pageSize: PAGE_SIZE,
      total,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    });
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
        description: "",
        reproductionSteps: parsed.data.reproductionSteps,
        expectedResult: parsed.data.expectedResult,
        actualResult: parsed.data.actualResult,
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

    revalidateIssueCaches();
    return NextResponse.json({ issue }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to create issue" }, { status: 500 });
  }
}
