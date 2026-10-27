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

function mergeMessages(prev: Message[], incoming: Message[]) {
  const byId = new Map(prev.map((message) => [message.id, message]));
  for (const message of incoming) {
    byId.set(message.id, message);
  }
  return [...byId.values()].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

/** iMessage-style curved bubble tail (bottom-left / bottom-right). */
function BubbleTail({ mine }: { mine: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute bottom-0 z-0 block h-8 w-4 overflow-visible",
        mine ? "-right-1.5" : "-left-1.5",
      )}
    >
      <svg
        viewBox="0 0 16 32"
        className="h-8 w-4"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {mine ? (
          <path
            d="M0 0c1.5 11 4 20 9 26.5C11.5 29.5 13.5 32 16 32H0V0z"
            fill="var(--ink)"
          />
        ) : (
          <>
            <path
              d="M16 0c-1.5 11-4 20-9 26.5C4.5 29.5 2.5 32 0 32h16V0z"
              fill="var(--surface)"
            />
            <path
              d="M15 1.2c-1.3 10-3.6 18.2-8.2 24.2"
              stroke="var(--border)"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
    </span>
  );
}

export function IssueChat({
  issueId,
  initialMessages,
  currentUserId,
  initialHasMore = false,
  canPost = true,
}: {
  issueId: string;
  initialMessages: Message[];
  currentUserId: string;
  initialHasMore?: boolean;
  canPost?: boolean;
}) {
  const t = useT();
  const [messages, setMessages] = useState(initialMessages);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  useEffect(() => {
    if (!stickToBottom.current) return;
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function pullLatest() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/issues/${issueId}/messages?limit=50`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const incoming: Message[] = data.messages ?? [];
        setMessages((prev) => mergeMessages(prev, incoming));
        if (!hasMore) {
          setHasMore(Boolean(data.hasMore));
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
      }
    }

    const interval = window.setInterval(() => {
      void pullLatest();
    }, 8000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void pullLatest();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [issueId, hasMore]);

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
    <div className="flex h-[min(32rem,calc(100dvh-11rem))] min-h-[18rem] flex-col overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface-raised)]">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/50 px-3 py-3 sm:px-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t("issues.chatTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {t("issues.chatSubtitle")}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void refreshMessages()}
          disabled={refreshing || sending}
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
          />
          {t("issues.chatRefresh")}
        </Button>
      </div>
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-7 py-4">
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
                    "relative z-[1] max-w-[min(85%,24rem)] px-3.5 py-2.5 text-sm",
                    mine
                      ? "rounded-[1.5rem] rounded-br-md bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "rounded-[1.5rem] rounded-bl-md bg-[var(--surface)] text-[var(--ink)] ring-1 ring-[var(--border)]",
                  )}
                >
                  <BubbleTail mine={mine} />
                  <p
                    className={cn(
                      "relative z-[1] mb-1 text-[11px]",
                      mine
                        ? "text-[var(--primary-fg)]/70"
                        : "text-[var(--muted)]",
                    )}
                  >
                    {m.author.name} · {roleLabel(m.author.role, t)} ·{" "}
                    {format(new Date(m.createdAt), "MMM d, HH:mm")}
                  </p>
                  <div className="relative z-[1]">
                    <ChatMessageBody body={m.body} mine={mine} />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      {canPost ? (
        <form
          onSubmit={onSubmit}
          className="border-t border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4"
        >
          <div className="flex items-start gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-raised)] p-2 shadow-[inset_0_1px_0_color-mix(in_oklch,var(--ink)_6%,transparent)] focus-within:border-[var(--ink)]/35">
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t("issues.chatPlaceholder")}
              className="!h-[7.5rem] !min-h-[7.5rem] !max-h-[7.5rem] flex-1 resize-none overflow-y-auto !border-0 !bg-transparent px-2 py-2 !shadow-none focus-visible:!ring-0"
              rows={5}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!sending && !refreshing && body.trim()) {
                    e.currentTarget.form?.requestSubmit();
                  }
                }
              }}
            />
            <Button
              type="submit"
              size="icon"
              disabled={sending || refreshing || !body.trim()}
              className="mt-0.5 h-10 w-10 shrink-0 rounded-xl"
              aria-label={t("issues.chatSend")}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
