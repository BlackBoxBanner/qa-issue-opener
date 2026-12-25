"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/locale-provider";
import { testCaseStatusLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils";

export type TestCaseOption = {
  id: string;
  code: string;
  title: string;
  status: string;
};

type TestCaseSearchSelectProps = {
  id?: string;
  excludeIds?: string[];
  onSelect: (testCase: TestCaseOption) => void;
  disabled?: boolean;
};

export function TestCaseSearchSelect({
  id,
  excludeIds = [],
  onSelect,
  disabled,
}: TestCaseSearchSelectProps) {
  const t = useT();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<TestCaseOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const excludeKey = excludeIds.join("|");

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
        const res = await fetch(`/api/test-cases?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        const exclude = new Set(excludeKey ? excludeKey.split("|") : []);
        const rows = Array.isArray(data.testCases)
          ? (data.testCases as TestCaseOption[])
              .filter((row) => !exclude.has(row.id))
              .map((row) => ({
                id: row.id,
                code: row.code,
                title: row.title,
                status: row.status,
              }))
          : [];
        setOptions(rows);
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
  }, [open, query, excludeKey]);

  function selectCase(testCase: TestCaseOption) {
    onSelect(testCase);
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
      selectCase(options[highlight]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <Input
        id={id}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={t("issues.testCaseSearchPlaceholder")}
        disabled={disabled}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open}
        role="combobox"
        autoComplete="off"
      />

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
              {t("issues.testCaseSearchEmpty")}
            </li>
          ) : null}
          {options.map((testCase, index) => (
            <li
              key={testCase.id}
              role="option"
              aria-selected={index === highlight}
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
                  selectCase(testCase);
                }}
              >
                <span className="font-mono text-xs text-[var(--muted)]">
                  {testCase.code}
                </span>
                <span className="truncate text-sm text-[var(--ink)]">
                  {testCase.title}
                </span>
                <span className="text-xs text-[var(--muted)]">
                  {testCaseStatusLabel(testCase.status, t)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
