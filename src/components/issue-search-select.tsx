"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/locale-provider";
import { statusLabel } from "@/i18n/labels";
import { BACKLOG_SEARCH_API } from "@/lib/backlog-list-where";
import { cn } from "@/lib/utils";

type IssueOption = {
  id: string;
  code: string;
  title: string;
  status: string;
  issueId?: string | null;
};

type IssueSearchSelectProps = {
  id?: string;
  value: string;
  selectedTitle?: string | null;
  onChange: (issueId: string, issue?: IssueOption | null) => void;
  disabled?: boolean;
};

export function IssueSearchSelect({
  id,
  value,
  selectedTitle,
  onChange,
  disabled,
}: IssueSearchSelectProps) {
  const t = useT();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<IssueOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [pickedLabel, setPickedLabel] = useState("");

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: "1" });
        if (query.trim()) params.set("q", query.trim());
        const res = await fetch(`${BACKLOG_SEARCH_API}?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        const issues = Array.isArray(data.items)
          ? (data.items as IssueOption[]).map((item) => ({
              id: item.id,
              code: item.code,
              title: item.title,
              status: item.status,
              issueId: item.issueId ?? null,
            }))
          : [];
        setOptions(issues);
        setHighlight(0);
      } catch {
        // ignore abort / network
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query]);

  function selectIssue(issue: IssueOption) {
    onChange(issue.id, issue);
    setPickedLabel(`${issue.code} ${issue.title}`);
    setQuery("");
    setOpen(false);
  }

  function clearSelection() {
    onChange("", null);
    setPickedLabel("");
    setQuery("");
    setOpen(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight((prev) =>
        options.length === 0 ? 0 : (prev + 1) % options.length,
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((prev) =>
        options.length === 0 ? 0 : (prev - 1 + options.length) % options.length,
      );
    } else if (event.key === "Enter" && options[highlight]) {
      event.preventDefault();
      selectIssue(options[highlight]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const displayLabel = value
    ? selectedTitle || pickedLabel || value
    : "";
  const showSelected = Boolean(value) && !open;

  return (
    <div ref={rootRef} className="relative">
      {showSelected ? (
        <div className="flex h-[var(--control-h)] min-h-[var(--control-h)] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3">
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left text-sm text-[var(--ink)]"
            onClick={() => {
              setQuery("");
              setOpen(true);
            }}
            disabled={disabled}
          >
            <span className="font-medium">{displayLabel}</span>
          </button>
          <button
            type="button"
            className="rounded p-1 text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
            onClick={clearSelection}
            disabled={disabled}
            aria-label={t("testCases.clearLinkedIssue")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <Input
          id={id}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={t("testCases.issueSearchPlaceholder")}
          disabled={disabled}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={open}
          role="combobox"
          autoComplete="off"
        />
      )}

      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-[var(--border)] bg-[var(--surface-raised)] py-1 shadow-md"
        >
          {loading && options.length === 0 ? (
            <li className="px-3 py-2 text-sm text-[var(--muted)]">
              {t("common.loading")}
            </li>
          ) : null}
          {!loading && options.length === 0 ? (
            <li className="px-3 py-2 text-sm text-[var(--muted)]">
              {t("testCases.issueSearchEmpty")}
            </li>
          ) : null}
          {options.map((issue, index) => (
            <li
              key={issue.id}
              role="option"
              aria-selected={index === highlight || issue.id === value}
            >
              <button
                type="button"
                className={cn(
                  "flex w-full flex-col gap-0.5 px-3 py-2 text-left",
                  index === highlight
                    ? "bg-[var(--hover)]"
                    : "hover:bg-[var(--hover)]",
                )}
                onMouseEnter={() => setHighlight(index)}
                onMouseDown={(event) => {
                  event.preventDefault();
                  selectIssue(issue);
                }}
              >
                <span className="truncate text-sm text-[var(--ink)]">
                  <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                    {issue.code}
                  </span>
                  {issue.title}
                </span>
                <span className="text-xs text-[var(--muted)]">
                  {statusLabel(issue.status, t)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
