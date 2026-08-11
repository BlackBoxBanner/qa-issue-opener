"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { RefreshCw, Send } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
}: {
  issueId: string;
  initialMessages: Message[];
  currentUserId: string;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function refreshMessages() {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/issues/${issueId}/messages`);
      if (!res.ok) {
        toast.error("Could not refresh chat");
        return;
      }
      const data = await res.json();
      setMessages(data.messages);
    } finally {
      setRefreshing(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/issues/${issueId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (!res.ok) {
        toast.error("Could not send message");
        return;
      }
      const data = await res.json();
      setMessages((prev) => {
        if (prev.some((m) => m.id === data.message.id)) return prev;
        return [...prev, data.message];
      });
      setBody("");
      // Pull latest from server so the thread stays consistent after send
      await refreshMessages();
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[28rem] flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-white">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ink)]">Issue chat</h3>
          <p className="text-xs text-[var(--muted)]">
            Not live — refresh to load new messages
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={refreshMessages}
          disabled={refreshing || sending}
        >
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          Refresh
        </Button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--muted)]">
            No messages yet. Start the conversation, then refresh to see replies.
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
                      ? "bg-[var(--primary)] text-white"
                      : "bg-[var(--surface)] text-[var(--ink)]",
                  )}
                >
                  <p
                    className={cn(
                      "mb-1 text-[11px]",
                      mine ? "text-white/70" : "text-[var(--muted)]",
                    )}
                  >
                    {m.author.name} · {m.author.role} ·{" "}
                    {format(new Date(m.createdAt), "MMM d, HH:mm")}
                  </p>
                  <p className="whitespace-pre-wrap">{m.body}</p>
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
          placeholder="Write a message…"
          className="min-h-[44px] resize-none"
          rows={2}
        />
        <Button
          type="submit"
          disabled={sending || refreshing || !body.trim()}
          className="self-end"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
