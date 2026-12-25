import { prisma } from "@/lib/db";

export async function getAppSetting(key: string, fallback = ""): Promise<string> {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  return row?.value ?? fallback;
}

export async function getIssueCreateSettings(): Promise<{
  requireMedia: boolean;
  mediaHint: string;
}> {
  const [requireRaw, hint] = await Promise.all([
    getAppSetting("require_media_url", "false"),
    getAppSetting(
      "default_media_hint",
      "Prefer short video URLs (Loom, Drive, S3, etc.)",
    ),
  ]);
  return {
    requireMedia: requireRaw === "true",
    mediaHint: hint,
  };
}