import { cache } from "react";
import { getAppSetting } from "@/lib/app-settings";
import {
  WORKSPACE_SETTINGS,
  type WorkspaceSettingDef,
} from "@/lib/workspace-settings";

export const getSettingValue = cache(async function getSettingValue(
  key: string,
  fallback = "",
): Promise<string> {
  const def = WORKSPACE_SETTINGS.find((f) => f.key === key);
  return getAppSetting(key, def?.defaultValue ?? fallback);
});

export async function getSettingBool(key: string, fallback = false) {
  const value = await getSettingValue(key, fallback ? "true" : "false");
  return value === "true" || value === "1" || value === "yes";
}

export function settingDefault(def: WorkspaceSettingDef) {
  return def.defaultValue ?? "";
}
