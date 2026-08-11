import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";

export async function GET() {
  try {
    await requireSession();
    const developers = await prisma.user.findMany({
      where: { role: "DEVELOPER", active: true },
      select: { id: true, name: true, username: true },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ developers });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load developers" }, { status: 500 });
  }
}
