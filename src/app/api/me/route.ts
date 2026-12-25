import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import {
  getUserPreferences,
  upsertUserPreferences,
} from "@/lib/user-preferences-server";
import { profileUpdateSchema, userPreferencesSchema } from "@/lib/validators";

export async function GET() {
  try {
    const sessionUser = await requireSession();
    const [user, preferences] = await Promise.all([
      prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
        },
      }),
      getUserPreferences(sessionUser.id),
    ]);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user, preferences });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const sessionUser = await requireSession();
    const body = await req.json().catch(() => null);
    if (body === null || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    if (body.preferences !== undefined) {
      const parsed = userPreferencesSchema.safeParse(body.preferences);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.flatten() },
          { status: 400 },
        );
      }
      const preferences = await upsertUserPreferences(
        sessionUser.id,
        parsed.data,
      );
      return NextResponse.json({ preferences });
    }

    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const user = await prisma.user.update({
      where: { id: sessionUser.id },
      data: { name: parsed.data.name },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
      },
    });

    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[PATCH /api/me]", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 },
    );
  }
}
