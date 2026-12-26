import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { revalidateSettingsCaches } from "@/lib/revalidate-issues";
import { requireRole } from "@/lib/session";
import { settingSchema } from "@/lib/validators";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    const settings = await prisma.appSetting.findMany({ orderBy: { key: "asc" } });
    return NextResponse.json({ settings });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = settingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const setting = await prisma.appSetting.upsert({
      where: { key: parsed.data.key },
      create: {
        key: parsed.data.key,
        value: parsed.data.value,
        updatedById: admin.id,
      },
      update: {
        value: parsed.data.value,
        updatedById: admin.id,
      },
    });

    revalidateSettingsCaches();

    await recordActivity({
      actorId: admin.id,
      action: "settings.update",
      targetType: "setting",
      targetId: setting.key,
      summary: `Updated workspace setting “${setting.key}”`,
    });

    return NextResponse.json({ setting });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to save setting" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const key = new URL(req.url).searchParams.get("key")?.trim();
    if (!key) {
      return NextResponse.json({ error: "Missing key" }, { status: 400 });
    }

    try {
      await prisma.appSetting.delete({ where: { key } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        return NextResponse.json({ error: "Setting not found" }, { status: 404 });
      }
      throw error;
    }

    revalidateSettingsCaches();

    await recordActivity({
      actorId: admin.id,
      action: "settings.update",
      targetType: "setting",
      targetId: key,
      summary: `Deleted workspace setting “${key}”`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to delete setting" }, { status: 500 });
  }
}
