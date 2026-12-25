"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocale, useT } from "@/i18n/locale-provider";
import { mapApiError, roleLabel } from "@/i18n/labels";
import type { AppRole } from "@/lib/types";
import { cn } from "@/lib/utils";

type ActivityUser = {
  id: string;
  name: string;
  username: string;
  role: AppRole;
  active: boolean;
};

type ActivityItem = {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  summary: string;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    username: string;
    role: AppRole;
  };
};

const ALL_USERS = "__all__";

function actionLabel(
  action: string,
  t: (key: string, params?: Record<string, string | number>) => string,
) {
  const key = `admin.activityAction_${action.replace(/\./g, "_")}`;
  const label = t(key);
  return label === key ? action : label;
}

function activityTargetHref(
  targetType: string | null,
  targetId: string | null,
): string | null {
  if (!targetType || !targetId) return null;
  switch (targetType) {
    case "ticket":
      return `/tickets/${targetId}`;
    case "backlog_item":
      return `/backlog/${targetId}`;
    case "task":
      return `/tasks/${targetId}`;
    case "sprint":
      return `/sprints/${targetId}`;
    case "release":
      return `/releases/${targetId}`;
    case "test_case":
      return `/test-cases/${targetId}`;
    case "project":
      return `/projects/${targetId}`;
    default:
      return null;
  }
}

export function AdminActivityClient({
  users,
  initialItems,
  initialNextCursor,
}: {
  users: ActivityUser[];
  initialItems: ActivityItem[];
  initialNextCursor: string | null;
}) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const [userId, setUserId] = useState(ALL_USERS);
  const [items, setItems] = useState(initialItems);
  const [nextCursor, setNextCursor] = useState(initialNextCursor);
  const [pending, startTransition] = useTransition();
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const load = useCallback(
    (nextUserId: string, cursor?: string | null, append = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      startTransition(async () => {
        try {
          const params = new URLSearchParams();
          if (nextUserId !== ALL_USERS) params.set("userId", nextUserId);
          if (cursor) params.set("cursor", cursor);
          const res = await fetch(`/api/admin/activity?${params.toString()}`, {
            signal: controller.signal,
          });
          const data = await res.json().catch(() => ({}));
          if (controller.signal.aborted) return;
          if (!res.ok) {
            toast.error(
              mapApiError(data.error, t) || t("admin.activityLoadFailed"),
            );
            return;
          }
          setItems((prev) =>
            append ? [...prev, ...(data.items as ActivityItem[])] : data.items,
          );
          setNextCursor(data.nextCursor ?? null);
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            return;
          }
          toast.error(t("admin.activityLoadFailed"));
        }
      });
    },
    [t],
  );

  function onFilterChange(value: string) {
    setUserId(value);
    setItems([]);
    setNextCursor(null);
    load(value);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("admin.eyebrow")}
        title={t("admin.activityTitle")}
        description={t("admin.activitySubtitle")}
        actions={
          <div className="w-full min-w-[12rem] sm:w-56">
            <Select value={userId} onValueChange={onFilterChange}>
              <SelectTrigger aria-label={t("admin.activityFilterUser")}>
                <SelectValue placeholder={t("admin.activityFilterUser")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_USERS}>
                  {t("admin.activityAllUsers")}
                </SelectItem>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.name} (@{user.username})
                    {!user.active ? ` · ${t("admin.statusRemoved")}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <div className="overflow-hidden rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)]">
        {items.length === 0 && !pending ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">
              {t("admin.activityEmptyTitle")}
            </p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t("admin.activityEmptyHint")}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {items.map((item) => {
              const href = activityTargetHref(item.targetType, item.targetId);
              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5"
                >
                  <div className="min-w-0 space-y-1">
                    {href ? (
                      <HoverPrefetchLink
                        href={href}
                        className="text-sm font-medium text-[var(--primary)] hover:underline"
                      >
                        {item.summary}
                      </HoverPrefetchLink>
                    ) : (
                      <p className="text-sm text-[var(--ink)]">
                        {item.summary}
                      </p>
                    )}
                    <p className="text-xs text-[var(--muted)]">
                      {item.actor.name} (@{item.actor.username}) ·{" "}
                      {roleLabel(item.actor.role, t)} ·{" "}
                      <span className="font-mono">
                        {actionLabel(item.action, t)}
                      </span>
                    </p>
                  </div>
                  <time
                    className="shrink-0 text-xs text-[var(--muted)]"
                    dateTime={item.createdAt}
                    title={new Date(item.createdAt).toLocaleString()}
                  >
                    {formatDistanceToNow(new Date(item.createdAt), {
                      addSuffix: true,
                      locale: dateLocale,
                    })}
                  </time>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {nextCursor ? (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className={cn(pending && "opacity-70")}
            onClick={() => load(userId, nextCursor, true)}
          >
            {pending ? t("admin.activityLoading") : t("admin.activityLoadMore")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
