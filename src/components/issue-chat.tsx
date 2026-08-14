"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { RefreshCw, Send } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ChatMessageBody } from "@/components/chat-message-body";
import { useT } from "@/i18n/locale-provider";
import { roleLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils";

type Message = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string; role: string };
};

export function IssueChat({
  issueId,
  initialMessages,
  currentUserId,
  initialHasMore = false,
}: {
  issueId: string;
  initialMessages: Message[];
  currentUserId: string;
  initialHasMore?: boolean;
}) {
  const t = useT();
  const [messages, setMessages] = useState(initialMessages);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  useEffect(() => {
    if (stickToBottom.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length]);

  async function refreshMessages() {
    setRefreshing(true);
    stickToBottom.current = true;
    try {
      const res = await fetch(`/api/issues/${issueId}/messages?limit=50`);
      if (!res.ok) {
        toast.error(t("errors.couldNotRefreshChat"));
        return;
      }
      const data = await res.json();
      setMessages(data.messages);
      setHasMore(Boolean(data.hasMore));
    } finally {
      setRefreshing(false);
    }
  }

  async function loadOlder() {
    if (!hasMore || loadingOlder || messages.length === 0) return;
    const list = listRef.current;
    const prevHeight = list?.scrollHeight ?? 0;
    const oldestId = messages[0]?.id;
    if (!oldestId) return;

    setLoadingOlder(true);
    stickToBottom.current = false;
    try {
      const res = await fetch(
        `/api/issues/${issueId}/messages?limit=50&before=${oldestId}`,
      );
      if (!res.ok) {
        toast.error(t("errors.couldNotLoadOlderMessages"));
        return;
      }
      const data = await res.json();
      const older: Message[] = data.messages ?? [];
      setMessages((prev) => {
        const existing = new Set(prev.map((m) => m.id));
        return [...older.filter((m) => !existing.has(m.id)), ...prev];
      });
      setHasMore(Boolean(data.hasMore));
      requestAnimationFrame(() => {
        if (list) {
          list.scrollTop = list.scrollHeight - prevHeight;
        }
      });
    } finally {
      setLoadingOlder(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    stickToBottom.current = true;
    try {
      const res = await fetch(`/api/issues/${issueId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (!res.ok) {
        toast.error(t("errors.couldNotSendMessage"));
        return;
      }
      const data = await res.json();
      setMessages((prev) => {
        if (prev.some((m) => m.id === data.message.id)) return prev;
        return [...prev, data.message];
      });
      setBody("");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[min(28rem,calc(100dvh-12rem))] min-h-[18rem] flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-3 py-3 sm:px-4">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ink)]">
            {t("issues.chatTitle")}
          </h3>
          <p className="text-xs text-[var(--muted)]">{t("issues.chatSubtitle")}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={refreshMessages}
          disabled={refreshing || sending}
        >
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          {t("issues.chatRefresh")}
        </Button>
      </div>
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {hasMore ? (
          <div className="flex justify-center pb-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadOlder}
              disabled={loadingOlder}
            >
              {loadingOlder ? t("common.loading") : t("issues.chatLoadOlder")}
            </Button>
          </div>
        ) : null}
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--muted)]">
            {t("issues.chatEmpty")}
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.author.id === currentUserId;
            return (
              <div
                key={m.id}
                className={cn("flex", mine ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
                    mine
                      ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "bg-[var(--surface)] text-[var(--ink)]",
                  )}
                >
                  <p
                    className={cn(
                      "mb-1 text-[11px]",
                      mine ? "text-[var(--primary-fg)]/70" : "text-[var(--muted)]",
                    )}
                  >
                    {m.author.name} · {roleLabel(m.author.role, t)} ·{" "}
                    {format(new Date(m.createdAt), "MMM d, HH:mm")}
                  </p>
                  <ChatMessageBody body={m.body} mine={mine} />
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
      <form
        onSubmit={onSubmit}
        className="flex gap-2 border-t border-[var(--border)] p-3"
      >
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("issues.chatPlaceholder")}
          className="min-h-[44px] resize-none"
          rows={2}
        />
        <Button
          type="submit"
          disabled={sending || refreshing || !body.trim()}
          className="self-end"
          aria-label={t("issues.chatSend")}
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
