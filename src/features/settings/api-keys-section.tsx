"use client";

import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { formatDistanceToNow } from "date-fns";
import { Copy, KeyRound, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
        const data = await res.json();
        if (!cancelled && res.ok) {
          setKeys(data.keys ?? []);
        }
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
    await navigator.clipboard.writeText(newToken);
    toast.success(t("settings.apiKeyCopied"));
  }

  async function copyConfig() {
    await navigator.clipboard.writeText(mcpConfig);
    toast.success(t("settings.apiKeyCopied"));
  }

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("settings.apiKeysTitle")}
        </h2>
        <p className="text-sm text-[var(--muted)]">
          {t("settings.apiKeysSubtitle")}
        </p>
      </div>

      <div className="divide-y divide-[var(--border)] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="px-4 py-4 sm:px-5">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--muted)]" />
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              {t("settings.createApiKey")}
            </h3>
          </div>
          <form
            onSubmit={onCreate}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <Label htmlFor="api-key-name">{t("settings.apiKeyName")}</Label>
              <Input
                id="api-key-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("settings.apiKeyNamePlaceholder")}
                required
                minLength={1}
                maxLength={80}
              />
            </div>
            <Button
              type="submit"
              className="w-full shrink-0 sm:w-auto"
              disabled={pending || !name.trim()}
            >
              {t("settings.createApiKey")}
            </Button>
          </form>

          {newToken ? (
            <div className="mt-4 space-y-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-3">
              <p className="text-sm font-medium text-[var(--ink)]">
                {t("settings.apiKeyCreatedTitle")}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {t("settings.apiKeyCreatedHint")}
              </p>
              <code className="block overflow-x-auto rounded-md bg-[var(--surface-raised)] px-3 py-2 text-xs">
                {newToken}
              </code>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={copyToken}
              >
                <Copy className="h-4 w-4" />
                {t("settings.copyApiKey")}
              </Button>
            </div>
          ) : null}
        </div>

        <div className="px-4 py-4 sm:px-5">
          {loading ? (
            <p className="text-sm text-[var(--muted)]">{t("common.loading")}</p>
          ) : keys.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              {t("settings.noApiKeys")}
            </p>
          ) : (
            <ul className="space-y-3">
              {keys.map((key) => (
                <li
                  key={key.id}
                  className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--ink)]">
                      {key.name}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {key.prefix}… ·{" "}
                      {key.lastUsedAt
                        ? t("settings.apiKeyLastUsed", {
                            when: formatDistanceToNow(
                              new Date(key.lastUsedAt),
                              {
                                addSuffix: true,
                              },
                            ),
                          })
                        : t("settings.apiKeyNeverUsed")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={pending}
                    onClick={() => onRevoke(key.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                    {t("settings.revokeApiKey")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="px-4 py-4 sm:px-5">
          <h3 className="mb-1 text-sm font-semibold text-[var(--ink)]">
            {t("settings.mcpConnectionTitle")}
          </h3>
          <p className="mb-3 text-sm text-[var(--muted)]">
            {t("settings.mcpConnectionHint")}
          </p>
          <pre className="overflow-x-auto rounded-[var(--radius-control)] bg-[var(--surface)] p-3 text-xs">
            {mcpConfig}
          </pre>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={copyConfig}
          >
            <Copy className="h-4 w-4" />
            {t("settings.copyApiKey")}
          </Button>
        </div>
      </div>
    </section>
  );
}
