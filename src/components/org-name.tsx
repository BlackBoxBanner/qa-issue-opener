import { getSettingValue } from "@/lib/settings";

const DEFAULT_ORG_NAME = "QA Issue Opener";

export async function OrgName() {
  return getSettingValue("org_name", DEFAULT_ORG_NAME);
}

export { DEFAULT_ORG_NAME };
