import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { requireRole } from "@/lib/session";
import { z } from "zod";

const wipeSchema = z.object({
  action: z.enum(["qa_created", "open_issues", "chat", "everything"]),
  confirm: z.literal("WIPE"),
});

export async function POST(req: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = await req.json().catch(() => null);
    const parsed = wipeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid wipe request. Type WIPE to confirm." },
        { status: 400 },
      );
    }

    const { action } = parsed.data;
    let deleted = {
      issues: 0,
      messages: 0,
      notifications: 0,
      statusHistory: 0,
    };

    if (action === "chat") {
      const result = await prisma.message.deleteMany({});
      deleted.messages = result.count;
    } else if (action === "open_issues") {
      const result = await prisma.issue.deleteMany({
        where: { status: "OPEN" },
      });
      deleted.issues = result.count;
    } else if (action === "qa_created") {
      const result = await prisma.issue.deleteMany({
        where: { createdBy: { role: "QA" } },
      });
      deleted.issues = result.count;
    } else if (action === "everything") {
      // Users, UserPreference, and AppSetting are intentionally preserved.
      const [notifications, messages, statusHistory, issues] =
        await prisma.$transaction([
          prisma.notification.deleteMany({}),
          prisma.message.deleteMany({}),
          prisma.issueStatusHistory.deleteMany({}),
          prisma.issue.deleteMany({}),
        ]);
      // Reset short-id counter so the next issue is iss-0001 again.
      await prisma.issueCodeCounter.upsert({
        where: { id: 1 },
        create: { id: 1, nextSeq: 0 },
        update: { nextSeq: 0 },
      });
      deleted = {
        issues: issues.count,
        messages: messages.count,
        notifications: notifications.count,
        statusHistory: statusHistory.count,
      };
    }

    await recordActivity({
      actorId: admin.id,
      action: "workspace.wipe",
      summary: `Wiped workspace data (${action}): ${deleted.issues} issues, ${deleted.messages} messages`,
    });

    revalidateIssueCaches();
    return NextResponse.json({ ok: true, action, deleted });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to wipe data" }, { status: 500 });
  }
}
