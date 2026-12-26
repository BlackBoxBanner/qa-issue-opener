"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/locale-provider";
import {
  buildIssueAgentPrompt,
  type IssueAgentPromptInput,
} from "@/lib/issue-agent-prompt";

export async function copyToClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!ok) throw new Error("copy failed");
}

export function CopyAgentPromptButton({
  issue,
}: {
  issue: IssueAgentPromptInput;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  async function copyPrompt() {
    try {
      await copyToClipboard(buildIssueAgentPrompt(issue));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast.success(t("toasts.agentPromptCopied"));
    } catch {
      toast.error(t("errors.couldNotCopyAgentPrompt"));
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="shrink-0 text-[var(--muted)]"
      onClick={() => void copyPrompt()}
      aria-label={copied ? t("issues.copyAgentPromptCopied") : t("issues.copyAgentPromptAria")}
      title={t("issues.copyAgentPromptAria")}
    >
      {copied ? (
        <Check className="h-4 w-4" />
      ) : (
        <Copy className="h-4 w-4" />
      )}
    </Button>
  );
}
