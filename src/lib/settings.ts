import { cache } from "react";
import { prisma } from "@/lib/db";
import {
  WORKSPACE_SETTINGS,
  type WorkspaceSettingDef,
} from "@/lib/workspace-settings";

export const getSettingValue = cache(async function getSettingValue(
  key: string,
  fallback = "",
): Promise<string> {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  if (row) return row.value;
  const def = WORKSPACE_SETTINGS.find((f) => f.key === key);
  return def?.defaultValue ?? fallback;
});

export async function getSettingBool(key: string, fallback = false) {
  const value = await getSettingValue(key, fallback ? "true" : "false");
  return value === "true" || value === "1" || value === "yes";
}

export function settingDefault(def: WorkspaceSettingDef) {
  return def.defaultValue ?? "";
}
