import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import type { SessionUser } from "@/lib/permissions";
import type { AppRole } from "@/lib/types";

export function hashApiKey(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateApiKeyToken(): {
  token: string;
  prefix: string;
  tokenHash: string;
} {
  const raw = randomBytes(32).toString("base64url");
  const token = `qa_${raw}`;
  return {
    token,
    prefix: token.slice(0, 10),
    tokenHash: hashApiKey(token),
  };
}

export async function verifyApiKeyToken(
  token: string,
): Promise<SessionUser | null> {
  if (!token.startsWith("qa_")) return null;

  const tokenHash = hashApiKey(token);
  const apiKey = await prisma.apiKey.findFirst({
    where: {
      tokenHash,
      revokedAt: null,
      user: { active: true },
    },
    include: {
      user: {
        select: { id: true, username: true, name: true, role: true },
      },
    },
  });

  if (!apiKey) return null;

  const now = new Date();
  const fiveMinutesAgo = now.getTime() - 5 * 60 * 1000;
  if (!apiKey.lastUsedAt || apiKey.lastUsedAt.getTime() < fiveMinutesAgo) {
    void prisma.apiKey
      .update({
        where: { id: apiKey.id },
        data: { lastUsedAt: now },
      })
      .catch(() => {});
  }

  return {
    id: apiKey.user.id,
    username: apiKey.user.username,
    name: apiKey.user.name,
    role: apiKey.user.role as AppRole,
  };
}
