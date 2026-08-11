export type SettingFieldType = "text" | "textarea" | "toggle";

export type WorkspaceSettingDef = {
  key: string;
  label: string;
  description: string;
  type: SettingFieldType;
  placeholder?: string;
  defaultValue?: string;
};

/** Canonical workspace settings shown as labeled controls (not raw keys). */
export const WORKSPACE_SETTINGS: WorkspaceSettingDef[] = [
  {
    key: "org_name",
    label: "Organization name",
    description: "Shown in the app chrome and status reports.",
    type: "text",
    placeholder: "Acme QA",
    defaultValue: "QA Issue Opener",
  },
  {
    key: "default_media_hint",
    label: "Media URL guidance",
    description:
      "Helper copy shown when QA attaches a photo or video link. Prefer short video URLs.",
    type: "textarea",
    placeholder: "Prefer Loom / Drive / S3 video links…",
    defaultValue: "Prefer short video URLs (Loom, Drive, S3, etc.)",
  },
  {
    key: "require_media_url",
    label: "Require media URL on new issues",
    description: "When on, QA must include at least one media link before creating an issue.",
    type: "toggle",
    defaultValue: "false",
  },
  {
    key: "auto_assign_on_ack",
    label: "Assign developer on acknowledge",
    description:
      "When a developer moves an open/reopened issue to In Progress, assign it to them automatically.",
    type: "toggle",
    defaultValue: "true",
  },
];

export const KNOWN_SETTING_KEYS = new Set(
  WORKSPACE_SETTINGS.map((field) => field.key),
);
