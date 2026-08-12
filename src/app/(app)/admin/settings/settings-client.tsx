"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  KNOWN_SETTING_KEYS,
  WORKSPACE_SETTINGS,
} from "@/lib/workspace-settings";
import { cn } from "@/lib/utils";

type Setting = { id: string; key: string; value: string };

function toMap(settings: Setting[]) {
  return Object.fromEntries(settings.map((s) => [s.key, s.value]));
}

export function AdminSettingsClient({
  settings: initial,
}: {
  settings: Setting[];
}) {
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
  const [pending, startTransition] = useTransition();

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

  const customSettings = settings.filter((s) => !KNOWN_SETTING_KEYS.has(s.key));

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
        toast.success("Workspace settings saved");
      } catch {
        toast.error("Could not save settings");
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
      toast.error("That key is already managed above");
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
        toast.success("Custom setting added");
      } catch {
        toast.error("Could not add setting");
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
        toast.success("Setting removed");
      } catch {
        toast.error("Could not remove setting");
      }
    });
  }

  return (
    <div className="relative space-y-8 pb-24">
      <section className="space-y-1">
        <p className="text-sm font-medium text-[var(--accent)]">Administration</p>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
          Workspace
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Change labeled options below. Save once when you are done — no raw
          key typing required for everyday setup.
        </p>
      </section>

      <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
        {WORKSPACE_SETTINGS.map((field) => {
          const value = draft[field.key] ?? field.defaultValue ?? "";
          const dirty = (draft[field.key] ?? "") !== (baseline[field.key] ?? "");

          return (
            <div
              key={field.key}
              className="grid gap-4 px-4 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:items-start sm:gap-8 sm:px-5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Label className="text-[var(--ink)]">{field.label}</Label>
                  {dirty ? (
                    <span className="rounded bg-[var(--warning-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--warning-ink)]">
                      Unsaved
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">{field.description}</p>
              </div>

              <div>
                {field.type === "textarea" ? (
                  <Textarea
                    value={value}
                    onChange={(e) => setField(field.key, e.target.value)}
                    placeholder={field.placeholder}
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
                    <span className="sr-only">{field.label}</span>
                  </button>
                ) : (
                  <Input
                    value={value}
                    onChange={(e) => setField(field.key, e.target.value)}
                    placeholder={field.placeholder}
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
            <p className="text-sm font-medium text-[var(--ink)]">Advanced keys</p>
            <p className="text-xs text-[var(--muted)]">
              Custom key/value pairs for backend flags not listed above
            </p>
          </div>
          <span className="text-xs font-medium text-[var(--muted)]">
            {advancedOpen ? "Hide" : "Show"}
          </span>
        </button>

        {advancedOpen ? (
          <div className="space-y-4 border-t border-[var(--border)] px-4 py-4 sm:px-5">
            {customSettings.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                No custom keys yet. Add one only if you know what it controls.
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
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => onDeleteCustom(setting.key)}
                      aria-label={`Delete ${setting.key}`}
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
                placeholder="custom_key"
                required
              />
              <Input
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                placeholder="value"
                required
              />
              <Button type="submit" variant="secondary" disabled={pending}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </form>
          </div>
        ) : null}
      </section>

      {isDirty ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[color-mix(in_oklch,var(--surface-raised)_92%,transparent)] shadow-[0_-8px_24px_oklch(0.2_0.02_270/0.2)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm text-[var(--muted)]">
              {dirtyKeys.length === 1
                ? "1 unsaved change"
                : `${dirtyKeys.length} unsaved changes`}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={onDiscard}
              >
                Discard
              </Button>
              <Button type="button" disabled={pending} onClick={onSaveAll}>
                <Save className="h-4 w-4" />
                {pending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
