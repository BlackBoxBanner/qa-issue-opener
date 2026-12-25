import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { performWipe, WIPE_ACTIONS } from "@/lib/admin-wipe";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { requireRole } from "@/lib/session";
import { z } from "zod";

const wipeSchema = z.object({
  action: z.enum(WIPE_ACTIONS),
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
    // Users, UserPreference, AppSetting, Workspace, and Project are kept.
    const deleted = await prisma.$transaction(
      (tx) => performWipe(action, tx),
      { timeout: 60_000 },
    );

    await recordActivity({
      actorId: admin.id,
      action: "workspace.wipe",
      summary: `Wiped workspace data (${action}): ${deleted.tickets} tickets, ${deleted.backlogItems} backlog items, ${deleted.tasks} tasks, ${deleted.issues} issues, ${deleted.messages} messages`,
    });

    revalidateIssueCaches();
    return NextResponse.json({ ok: true, action, deleted });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to wipe data" }, { status: 500 });
  }
}
