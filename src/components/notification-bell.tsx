"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Bell } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/locale-provider";
import { localizeNotification } from "@/i18n/localize-notification";
import { cn } from "@/lib/utils";

type NotificationItem = {
  id: string;
  type?: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  issue?: { id: string; title: string } | null;
  ticket?: { id: string; title: string } | null;
  task?: { id: string } | null;
  backlogItem?: { id: string; code?: string; title?: string } | null;
};

const POLL_MS = 60_000;
const VISIBILITY_COOLDOWN_MS = 10_000;

export function NotificationBell() {
  const { t, locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  const mountedRef = useRef(true);
  const openRef = useRef(false);
  const activeAbortRef = useRef<AbortController | null>(null);
  const lastSummaryRef = useRef<{
    unreadCount: number;
    latestId: string | null;
  } | null>(null);
  const lastFetchAtRef = useRef(0);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const loadFull = useCallback(async () => {
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    try {
      const res = await fetch("/api/notifications", {
        signal: controller.signal,
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!mountedRef.current || controller.signal.aborted) return;
      lastFetchAtRef.current = Date.now();
      lastSummaryRef.current = {
        unreadCount: data.unreadCount,
        latestId: data.notifications?.[0]?.id ?? null,
      };
      setItems(data.notifications);
      setUnread(data.unreadCount);
    } catch (error) {
      if ((error as { name?: string })?.name === "AbortError") return;
      // Silently ignore transient polling failures
    }
  }, []);

  const loadSummary = useCallback(async () => {
    if (openRef.current) {
      await loadFull();
      return;
    }
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    try {
      const res = await fetch("/api/notifications?summary=1", {
        signal: controller.signal,
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        unreadCount: number;
        latestId: string | null;
      };
      if (!mountedRef.current || controller.signal.aborted) return;
      lastFetchAtRef.current = Date.now();
      const prev = lastSummaryRef.current;
      if (
        prev &&
        prev.unreadCount === data.unreadCount &&
        prev.latestId === data.latestId
      ) {
        return;
      }
      lastSummaryRef.current = {
        unreadCount: data.unreadCount,
        latestId: data.latestId,
      };
      setUnread(data.unreadCount);
    } catch (error) {
      if ((error as { name?: string })?.name === "AbortError") return;
      // Silently ignore transient polling failures
    }
  }, [loadFull]);

  const load = loadFull;

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;
    let idleId: number | undefined;
    let timeoutId: number | undefined;

    const tick = () => {
      if (cancelled) return;
      if (typeof document !== "undefined" && document.hidden) return;
      void loadSummary();
    };

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(tick, { timeout: 2000 });
    } else {
      timeoutId = window.setTimeout(tick, 1500);
    }

    const intervalId = window.setInterval(tick, POLL_MS);

    const onVisibility = () => {
      if (document.hidden) return;
      if (Date.now() - lastFetchAtRef.current < VISIBILITY_COOLDOWN_MS) return;
      void loadSummary();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      mountedRef.current = false;
      activeAbortRef.current?.abort();
      if (
        idleId !== undefined &&
        typeof window.cancelIdleCallback === "function"
      ) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadSummary]);

  async function markAllRead() {
    if (unread === 0) return;
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        toast.error(t("errors.updateFailed"));
        return;
      }
      await load();
    } catch {
      toast.error(t("errors.updateFailed"));
    }
  }

  async function markOneRead(id: string) {
    const target = items.find((n) => n.id === id);
    if (!target || target.read) return;

    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
    setUnread((count) => Math.max(0, count - 1));

    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id] }),
      });
      if (!res.ok) throw new Error("Failed to mark notification read");
    } catch {
      if (!mountedRef.current) return;
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: false } : n)),
      );
      setUnread((count) => count + 1);
      toast.error(t("errors.updateFailed"));
    }
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
      }}
    >
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            unread > 0
              ? t("notifications.ariaLabelUnread", { count: unread })
              : t("notifications.ariaLabel")
          }
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unread > 0 ? (
            <span
              className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-semibold text-white"
              aria-hidden="true"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label={t("notifications.title")}
          className="z-50 w-[min(100vw-2rem,22rem)] overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] shadow-[var(--shadow-overlay)] outline-none"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2">
            <p className="text-sm font-semibold text-[var(--ink)]">
              {t("notifications.title")}
            </p>
            <button
              type="button"
              disabled={unread === 0}
              className="text-xs text-[var(--muted)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"
              onClick={markAllRead}
            >
              {t("notifications.markAllRead")}
            </button>
          </div>
          <div className="max-h-[min(20rem,70dvh)] overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-[var(--muted)]">
                {t("notifications.empty")}
              </p>
            ) : (
              items.map((n) => {
                const localized = localizeNotification(n, t);
                return (
                  <HoverPrefetchLink
                    key={n.id}
                    href={
                      n.task
                        ? `/tasks/${n.task.id}`
                        : n.ticket
                          ? `/tickets/${n.ticket.id}`
                          : n.backlogItem
                            ? `/backlog/${n.backlogItem.id}`
                            : n.issue
                              ? `/issues/${n.issue.id}`
                              : "/projects"
                    }
                    className={cn(
                      "block border-b border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--surface)]",
                      !n.read && "bg-[var(--unread)]",
                    )}
                    onClick={() => {
                      void markOneRead(n.id);
                      setOpen(false);
                    }}
                  >
                    <p className="text-sm font-medium text-[var(--ink)]">
                      {localized.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-[var(--muted)]">
                      {localized.body}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      {formatDistanceToNow(new Date(n.createdAt), {
                        addSuffix: true,
                        locale: dateLocale,
                      })}
                    </p>
                  </HoverPrefetchLink>
                );
              })
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
