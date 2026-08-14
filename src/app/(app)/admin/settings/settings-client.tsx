"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/locale-provider";
import {
  KNOWN_SETTING_KEYS,
  WORKSPACE_SETTINGS,
} from "@/lib/workspace-settings";
import { cn } from "@/lib/utils";

type Setting = { id: string; key: string; value: string };

type WipeAction = "qa_created" | "open_issues" | "chat" | "everything";

const FIELD_I18N: Record<
  string,
  { label: string; description: string; placeholder?: string }
> = {
  org_name: {
    label: "admin.orgNameLabel",
    description: "admin.orgNameDescription",
    placeholder: "admin.orgNamePlaceholder",
  },
  default_media_hint: {
    label: "admin.mediaHintLabel",
    description: "admin.mediaHintDescription",
    placeholder: "admin.mediaHintPlaceholder",
  },
  require_media_url: {
    label: "admin.requireMediaLabel",
    description: "admin.requireMediaDescription",
  },
  auto_assign_on_ack: {
    label: "admin.autoAssignLabel",
    description: "admin.autoAssignDescription",
  },
};

function toMap(settings: Setting[]) {
  return Object.fromEntries(settings.map((s) => [s.key, s.value]));
}

export function AdminSettingsClient({
  settings: initial,
}: {
  settings: Setting[];
}) {
  const t = useT();
  const router = useRouter();
  const [settings, setSettings] = useState(initial);
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const map = toMap(initial);
    for (const field of WORKSPACE_SETTINGS) {
      if (map[field.key] === undefined) {
        map[field.key] = field.defaultValue ?? "";
      }
    }
    return map;
  });
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [customKey, setCustomKey] = useState("");
  const [customValue, setCustomValue] = useState("");
  const [wipeConfirm, setWipeConfirm] = useState("");
  const [pending, startTransition] = useTransition();
  const [wiping, setWiping] = useState<WipeAction | null>(null);

  const baseline = useMemo(() => {
    const map = toMap(settings);
    for (const field of WORKSPACE_SETTINGS) {
      if (map[field.key] === undefined) {
        map[field.key] = field.defaultValue ?? "";
      }
    }
    return map;
  }, [settings]);

  const dirtyKeys = Object.keys(draft).filter(
    (key) => (draft[key] ?? "") !== (baseline[key] ?? ""),
  );
  const isDirty = dirtyKeys.length > 0;
  const wipeEnabled = wipeConfirm.trim() === "WIPE";

  const customSettings = settings.filter((s) => !KNOWN_SETTING_KEYS.has(s.key));

  const wipeActions: Array<{
    action: WipeAction;
    titleKey: string;
    descriptionKey: string;
    buttonKey: string;
  }> = [
    {
      action: "qa_created",
      titleKey: "admin.wipeQaTitle",
      descriptionKey: "admin.wipeQaDescription",
      buttonKey: "admin.wipeQaButton",
    },
    {
      action: "open_issues",
      titleKey: "admin.wipeOpenTitle",
      descriptionKey: "admin.wipeOpenDescription",
      buttonKey: "admin.wipeOpenButton",
    },
    {
      action: "chat",
      titleKey: "admin.wipeChatTitle",
      descriptionKey: "admin.wipeChatDescription",
      buttonKey: "admin.wipeChatButton",
    },
    {
      action: "everything",
      titleKey: "admin.wipeAllTitle",
      descriptionKey: "admin.wipeAllDescription",
      buttonKey: "admin.wipeAllButton",
    },
  ];

  function setField(key: string, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function saveKey(key: string, value: string) {
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    if (!res.ok) {
      throw new Error("Save failed");
    }
    const data = await res.json();
    return data.setting as Setting;
  }

  function onSaveAll() {
    startTransition(async () => {
      try {
        const updated: Setting[] = [];
        for (const key of dirtyKeys) {
          const setting = await saveKey(key, draft[key] ?? "");
          updated.push(setting);
        }
        setSettings((prev) => {
          const map = new Map(prev.map((s) => [s.key, s]));
          for (const s of updated) map.set(s.key, s);
          return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
        });
        toast.success(t("toasts.workspaceSettingsSaved"));
      } catch {
        toast.error(t("errors.couldNotSaveSettings"));
      }
    });
  }

  function onDiscard() {
    setDraft({ ...baseline });
  }

  async function onAddCustom(e: FormEvent) {
    e.preventDefault();
    const key = customKey.trim();
    if (!key) return;
    if (KNOWN_SETTING_KEYS.has(key)) {
      toast.error(t("errors.keyAlreadyManaged"));
      return;
    }
    startTransition(async () => {
      try {
        const setting = await saveKey(key, customValue);
        setSettings((prev) =>
          [...prev.filter((s) => s.key !== key), setting].sort((a, b) =>
            a.key.localeCompare(b.key),
          ),
        );
        setDraft((prev) => ({ ...prev, [key]: customValue }));
        setCustomKey("");
        setCustomValue("");
        toast.success(t("toasts.customSettingAdded"));
      } catch {
        toast.error(t("errors.couldNotAddSetting"));
      }
    });
  }

  async function onDeleteCustom(key: string) {
    startTransition(async () => {
      try {
        const res = await fetch(
          `/api/admin/settings?key=${encodeURIComponent(key)}`,
          { method: "DELETE" },
        );
        if (!res.ok) throw new Error("delete failed");
        setSettings((prev) => prev.filter((s) => s.key !== key));
        setDraft((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        toast.success(t("toasts.settingRemoved"));
      } catch {
        toast.error(t("errors.couldNotRemoveSetting"));
      }
    });
  }

  function onWipe(action: WipeAction) {
    if (!wipeEnabled || wiping) return;
    setWiping(action);
    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/wipe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, confirm: "WIPE" }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(
            typeof data.error === "string" ? data.error : t("admin.wipeFailed"),
          );
          return;
        }
        setWipeConfirm("");
        toast.success(t("admin.wipeSuccess"));
        router.refresh();
      } catch {
        toast.error(t("admin.wipeFailed"));
      } finally {
        setWiping(null);
      }
    });
  }

  return (
    <div className="relative space-y-8 pb-24">
      <section className="space-y-1">
        <p className="text-sm font-medium text-[var(--accent)]">
          {t("admin.eyebrow")}
        </p>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
          {t("admin.workspaceTitle")}
        </h1>
        <p className="text-sm text-[var(--muted)]">
          {t("admin.workspaceSubtitle")}
        </p>
      </section>

      <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
        {WORKSPACE_SETTINGS.map((field) => {
          const value = draft[field.key] ?? field.defaultValue ?? "";
          const dirty = (draft[field.key] ?? "") !== (baseline[field.key] ?? "");
          const i18n = FIELD_I18N[field.key];
          const label = i18n ? t(i18n.label) : field.label;
          const description = i18n ? t(i18n.description) : field.description;
          const placeholder = i18n?.placeholder
            ? t(i18n.placeholder)
            : field.placeholder;

          return (
            <div
              key={field.key}
              className="grid gap-4 px-4 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:items-start sm:gap-8 sm:px-5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Label className="text-[var(--ink)]">{label}</Label>
                  {dirty ? (
                    <span className="rounded bg-[var(--warning-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--warning-ink)]">
                      {t("common.unsaved")}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
              </div>

              <div>
                {field.type === "textarea" ? (
                  <Textarea
                    value={value}
                    onChange={(e) => setField(field.key, e.target.value)}
                    placeholder={placeholder}
                    rows={3}
                  />
                ) : field.type === "toggle" ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={value === "true"}
                    onClick={() =>
                      setField(field.key, value === "true" ? "false" : "true")
                    }
                    className={cn(
                      "relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]",
                      value === "true"
                        ? "bg-[var(--primary)]"
                        : "bg-[var(--border-strong)]",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block h-5 w-5 rounded-full bg-[var(--surface-raised)] shadow transition-transform duration-150",
                        value === "true" ? "translate-x-6" : "translate-x-1",
                      )}
                    />
                    <span className="sr-only">{label}</span>
                  </button>
                ) : (
                  <Input
                    value={value}
                    onChange={(e) => setField(field.key, e.target.value)}
                    placeholder={placeholder}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <button
          type="button"
          className="flex w-full items-center justify-between px-4 py-3 text-left sm:px-5"
          onClick={() => setAdvancedOpen((v) => !v)}
        >
          <div>
            <p className="text-sm font-medium text-[var(--ink)]">
              {t("admin.advancedKeys")}
            </p>
            <p className="text-xs text-[var(--muted)]">{t("admin.advancedHint")}</p>
          </div>
          <span className="text-xs font-medium text-[var(--muted)]">
            {advancedOpen ? t("common.hide") : t("common.show")}
          </span>
        </button>

        {advancedOpen ? (
          <div className="space-y-4 border-t border-[var(--border)] px-4 py-4 sm:px-5">
            {customSettings.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                {t("admin.noCustomKeys")}
              </p>
            ) : (
              <ul className="space-y-2">
                {customSettings.map((setting) => (
                  <li
                    key={setting.id}
                    className="flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-3 sm:flex-row sm:items-center"
                  >
                    <code className="shrink-0 text-xs text-[var(--muted)]">
                      {setting.key}
                    </code>
                    <Input
                      className="sm:flex-1"
                      value={draft[setting.key] ?? setting.value}
                      onChange={(e) => setField(setting.key, e.target.value)}
                      placeholder={t("admin.customValuePlaceholder")}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => onDeleteCustom(setting.key)}
                      aria-label={t("admin.deleteAria", { key: setting.key })}
                    >
                      <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <form
              onSubmit={onAddCustom}
              className="grid gap-2 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] p-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              <Input
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                placeholder={t("admin.customKeyPlaceholder")}
                required
              />
              <Input
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                placeholder={t("admin.customValuePlaceholder")}
                required
              />
              <Button
                type="submit"
                variant="secondary"
                className="w-full sm:w-auto"
                disabled={pending}
              >
                <Plus className="h-4 w-4" />
                {t("common.add")}
              </Button>
            </form>
          </div>
        ) : null}
      </section>

      <section className="space-y-4 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)]/40 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--danger)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("admin.dangerTitle")}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t("admin.dangerSubtitle")}
            </p>
          </div>
        </div>

        <div className="max-w-sm space-y-2">
          <Label htmlFor="wipe-confirm">{t("admin.confirmLabel")}</Label>
          <Input
            id="wipe-confirm"
            value={wipeConfirm}
            onChange={(e) => setWipeConfirm(e.target.value)}
            placeholder={t("admin.confirmPlaceholder")}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
          {wipeActions.map((item) => (
            <div
              key={item.action}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--ink)]">
                  {t(item.titleKey)}
                </p>
                <p className="mt-0.5 text-sm text-[var(--muted)]">
                  {t(item.descriptionKey)}
                </p>
              </div>
              <Button
                type="button"
                variant="danger"
                disabled={!wipeEnabled || pending || wiping !== null}
                onClick={() => onWipe(item.action)}
                className="w-full shrink-0 sm:w-auto"
              >
                <Trash2 className="h-4 w-4" />
                {wiping === item.action
                  ? t("common.updating")
                  : t(item.buttonKey)}
              </Button>
            </div>
          ))}
        </div>
      </section>

      {isDirty ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[color-mix(in_oklch,var(--surface-raised)_92%,transparent)] pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_oklch(0.2_0.02_270/0.2)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-col-reverse gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-center text-sm text-[var(--muted)] sm:text-left">
              {dirtyKeys.length === 1
                ? t("common.unsavedChange_one")
                : t("common.unsavedChange_other", { count: dirtyKeys.length })}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={onDiscard}
              >
                {t("common.discard")}
              </Button>
              <Button type="button" disabled={pending} onClick={onSaveAll}>
                <Save className="h-4 w-4" />
                {pending ? t("common.saving") : t("issues.saveChanges")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
