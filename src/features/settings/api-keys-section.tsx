"use client";

import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { formatDistanceToNow } from "date-fns";
import { ChevronDown, ChevronRight, Copy, KeyRound, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SettingsRow, SettingsSection } from "@/features/settings/settings-primitives";
import { useLocale } from "@/i18n/locale-provider";

type ApiKeyRow = {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  createdAt: string;
};

export function ApiKeysSection() {
  const { t } = useLocale();
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [name, setName] = useState("");
  const [newToken, setNewToken] = useState<string | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, startTransition] = useTransition();

  const mcpUrl = useMemo(() => {
    if (typeof window === "undefined") return "/api/mcp";
    return `${window.location.origin}/api/mcp`;
  }, []);

  const mcpConfig = useMemo(
    () =>
      JSON.stringify(
        {
          mcpServers: {
            "qa-issue-opener": {
              type: "http",
              url: mcpUrl,
              headers: {
                Authorization: "Bearer YOUR_API_KEY",
              },
            },
          },
        },
        null,
        2,
      ),
    [mcpUrl],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/me/api-keys");
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok) {
          setKeys(data.keys ?? []);
        }
      } catch {
        /* leave list empty on transient load failure */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function onCreate(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await fetch("/api/me/api-keys", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name.trim() }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(
            typeof data.error === "string"
              ? data.error
              : t("errors.couldNotCreateApiKey"),
          );
          return;
        }
        setKeys((prev) => [data.key, ...prev]);
        setNewToken(data.token);
        setName("");
        toast.success(t("toasts.apiKeyCreated"));
      } catch {
        toast.error(t("errors.couldNotCreateApiKey"));
      }
    });
  }

  function onRevoke(id: string) {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/me/api-keys/${id}`, { method: "DELETE" });
        if (!res.ok) {
          toast.error(t("errors.couldNotRevokeApiKey"));
          return;
        }
        setKeys((prev) => prev.filter((key) => key.id !== id));
        toast.success(t("toasts.apiKeyRevoked"));
      } catch {
        toast.error(t("errors.couldNotRevokeApiKey"));
      }
    });
  }

  async function copyToken() {
    if (!newToken) return;
    try {
      await navigator.clipboard.writeText(newToken);
      toast.success(t("settings.apiKeyCopied"));
    } catch {
      toast.error(t("errors.couldNotCopyAgentPrompt"));
    }
  }

  async function copyConfig() {
    try {
      await navigator.clipboard.writeText(mcpConfig);
      toast.success(t("settings.configCopied"));
    } catch {
      toast.error(t("errors.couldNotCopyAgentPrompt"));
    }
  }

  return (
    <SettingsSection
      title={t("settings.apiKeysTitle")}
      description={t("settings.apiKeysSubtitle")}
      aside={
        !loading && keys.length > 0 ? (
          <span className="font-mono text-[11px] text-[var(--muted)]">
            {keys.length}
          </span>
        ) : undefined
      }
    >
      <form onSubmit={onCreate}>
        <SettingsRow
          label={t("settings.apiKeyName")}
          htmlFor="api-key-name"
          description={t("settings.apiKeyNamePlaceholder")}
        >
          <div className="flex gap-2">
            <Input
              id="api-key-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("settings.apiKeyNamePlaceholder")}
              required
              minLength={1}
              maxLength={80}
              className="min-w-0 flex-1"
            />
            <Button
              type="submit"
              size="sm"
              className="shrink-0"
              disabled={pending || !name.trim()}
            >
              {t("settings.createApiKey")}
            </Button>
          </div>
        </SettingsRow>
      </form>

      {newToken ? (
        <div className="space-y-2.5 bg-[var(--warning-soft)] px-4 py-4 sm:px-5">
          <div className="space-y-0.5">
            <p className="text-[13px] font-semibold text-[var(--warning-ink)]">
              {t("settings.apiKeyCreatedTitle")}
            </p>
            <p className="text-[12px] text-[var(--warning-ink)]/90">
              {t("settings.apiKeyCreatedHint")}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] px-3 py-2 font-mono text-[12px] text-[var(--ink)]">
              {newToken}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="shrink-0"
              onClick={copyToken}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {t("settings.copyApiKey")}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="px-4 py-4 sm:px-5">
        <p className="mb-2.5 text-[12px] font-medium text-[var(--muted)]">
          {t("settings.apiKeysListTitle")}
        </p>
        {loading ? (
          <p className="text-[13px] text-[var(--muted)]">{t("common.loading")}</p>
        ) : keys.length === 0 ? (
          <p className="text-[13px] text-[var(--muted)]">
            {t("settings.noApiKeys")}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)]">
            {keys.map((key) => (
              <li
                key={key.id}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <KeyRound
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--muted)]"
                    aria-hidden
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-[13px] font-medium text-[var(--ink)]">
                      {key.name}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--muted)]">
                      <code className="font-mono text-[11px]">
                        {key.prefix}…
                      </code>
                      <span aria-hidden>·</span>
                      <span>
                        {key.lastUsedAt
                          ? t("settings.apiKeyLastUsed", {
                              when: formatDistanceToNow(
                                new Date(key.lastUsedAt),
                                { addSuffix: true },
                              ),
                            })
                          : t("settings.apiKeyNeverUsed")}
                      </span>
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="shrink-0 text-[var(--danger)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                  disabled={pending}
                  onClick={() => onRevoke(key.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("settings.revokeApiKey")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="px-4 py-3.5 sm:px-5">
        <button
          type="button"
          onClick={() => setSetupOpen((v) => !v)}
          aria-expanded={setupOpen}
          className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-control)] text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/30"
        >
          <div className="min-w-0 space-y-0.5">
            <p className="text-[13px] font-medium text-[var(--ink)]">
              {t("settings.mcpConnectionTitle")}
            </p>
            <p className="text-[12px] text-[var(--muted)]">
              {t("settings.mcpConnectionHint")}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[var(--primary)]">
            {setupOpen
              ? t("settings.hideSetupGuide")
              : t("settings.showSetupGuide")}
            {setupOpen ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            )}
          </span>
        </button>

        {setupOpen ? (
          <div className="mt-3 space-y-2.5">
            <pre className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-3 font-mono text-[12px] leading-relaxed text-[var(--ink)]">
              {mcpConfig}
            </pre>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={copyConfig}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {t("settings.copyConfig")}
            </Button>
          </div>
        ) : null}
      </div>
    </SettingsSection>
  );
}
