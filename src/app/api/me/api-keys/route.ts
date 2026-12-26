import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { generateApiKeyToken } from "@/lib/api-keys";
import { requireSession } from "@/lib/session";
import { apiKeyCreateSchema } from "@/lib/validators";

export async function GET() {
  try {
    const user = await requireSession();
    const keys = await prisma.apiKey.findMany({
      where: { userId: user.id, revokedAt: null },
      select: {
        id: true,
        name: true,
        prefix: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      keys: keys.map((key) => ({
        ...key,
        lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
        createdAt: key.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to list API keys" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireSession();
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = apiKeyCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { token, prefix, tokenHash } = generateApiKeyToken();
    const key = await prisma.apiKey.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
        tokenHash,
        prefix,
      },
      select: {
        id: true,
        name: true,
        prefix: true,
        createdAt: true,
      },
    });

    await recordActivity({
      actorId: user.id,
      action: "api_key.create",
      targetType: "api_key",
      targetId: key.id,
      summary: `Created API key “${key.name}” (${key.prefix}…)`,
    });

    return NextResponse.json(
      {
        key: {
          ...key,
          createdAt: key.createdAt.toISOString(),
        },
        token,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to create API key" }, { status: 500 });
  }
}
