"use client";

import { useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { copyToClipboard } from "@/components/copy-agent-prompt-button";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/locale-provider";

async function fetchBacklogPrompt(itemId: string): Promise<string> {
  const res = await fetch(`/api/backlog-items/${itemId}/agent-prompt`, {
    method: "GET",
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as {
    prompt?: string;
    error?: string;
  };
  if (!res.ok || typeof data.prompt !== "string") {
    throw new Error(data.error || "Failed to load prompt");
  }
  return data.prompt;
}

export function CopyBacklogPromptButton({
  itemId,
}: {
  itemId: string;
}) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    if (loading) return;
    setLoading(true);
    try {
      const promptPromise = fetchBacklogPrompt(itemId);
      const canUseClipboardItem =
        typeof ClipboardItem !== "undefined" &&
        typeof navigator.clipboard?.write === "function";

      if (canUseClipboardItem) {
        try {
          const textBlob = promptPromise.then(
            (prompt) => new Blob([prompt], { type: "text/plain" }),
          );
          await navigator.clipboard.write([
            new ClipboardItem({ "text/plain": textBlob }),
          ]);
        } catch {
          await copyToClipboard(await promptPromise);
        }
      } else {
        await copyToClipboard(await promptPromise);
      }

      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast.success(t("toasts.agentPromptCopied"));
    } catch {
      toast.error(t("errors.couldNotCopyAgentPrompt"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      disabled={loading}
      onClick={() => void onCopy()}
      aria-label={t("backlog.copyAgentPromptAria")}
      title={t("backlog.copyAgentPromptAria")}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {copied
        ? t("backlog.copyAgentPromptCopied")
        : t("backlog.copyAgentPrompt")}
    </Button>
  );
}
