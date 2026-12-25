import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";

const DEFAULT_MEDIA_HINT = "Prefer short video URLs (Loom, Drive, S3, etc.)";

const fetchAllAppSettings = unstable_cache(
  async () => {
    const rows = await prisma.appSetting.findMany({
      select: { key: true, value: true },
    });
    return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<
      string,
      string
    >;
  },
  ["app-settings-map"],
  { revalidate: 60, tags: ["app-settings"] },
);

export async function getAppSetting(key: string, fallback = ""): Promise<string> {
  const map = await fetchAllAppSettings();
  return map[key] ?? fallback;
}

export async function getIssueCreateSettings(): Promise<{
  requireMedia: boolean;
  mediaHint: string;
}> {
  const map = await fetchAllAppSettings();
  return {
    requireMedia: (map.require_media_url ?? "false") === "true",
    mediaHint: map.default_media_hint ?? DEFAULT_MEDIA_HINT,
  };
}