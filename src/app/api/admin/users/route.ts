import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { revalidateUserCaches } from "@/lib/revalidate-issues";
import { requireRole } from "@/lib/session";
import { userCreateSchema } from "@/lib/validators";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    const users = await prisma.user.findMany({
      orderBy: [{ role: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        active: true,
        createdAt: true,
        _count: { select: { issuesCreated: true, issuesAssigned: true } },
      },
    });
    return NextResponse.json({ users });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to list users" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = userCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({
      where: { username: parsed.data.username },
    });
    if (existing) {
      return NextResponse.json({ error: "Username already in use" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        username: parsed.data.username,
        role: parsed.data.role,
        passwordHash,
      },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        active: true,
        createdAt: true,
      },
    });

    await recordActivity({
      actorId: admin.id,
      action: "user.create",
      targetType: "user",
      targetId: user.id,
      summary: `Created user ${user.name} (@${user.username}) as ${user.role}`,
    });

    revalidateUserCaches();
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}
