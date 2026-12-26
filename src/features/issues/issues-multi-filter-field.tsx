"use client";

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/locale-provider";
import {
  parseSearchParamTokens,
  removeFilterToken,
  toggleFilterToken,
} from "@/lib/issue-list-filters";
import { cn } from "@/lib/utils";

const VISIBLE_TOKEN_CAP = 2;

export type MultiFilterOption = {
  value: string;
  label: string;
  /** Lowercase prefix for type-to-select in the option list. */
  searchKey?: string;
};

type IssuesMultiFilterFieldProps = {
  fieldId: string;
  fieldLabel: string;
  paramKey: string;
  value: string | undefined;
  options: MultiFilterOption[];
  pushFilters: (overrides: Record<string, string | undefined>) => void;
  searchable?: boolean;
  compact?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function IssuesMultiFilterField({
  fieldId,
  fieldLabel,
  paramKey,
  value,
  options,
  pushFilters,
  searchable = false,
  compact = false,
  open,
  onOpenChange,
}: IssuesMultiFilterFieldProps) {
  const t = useT();
  const listId = useId();
  const hintId = useId();
  const matchCountId = useId();
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const [assigneeQuery, setAssigneeQuery] = useState("");

  const selected = useMemo(() => parseSearchParamTokens(value), [value]);

  const selectedOptions = useMemo(
    () =>
      selected
        .map((token) => options.find((o) => o.value === token))
        .filter((o): o is MultiFilterOption => Boolean(o)),
    [options, selected],
  );

  const filteredOptions = useMemo(() => {
    if (!searchable || !assigneeQuery.trim()) return options;
    const q = assigneeQuery.trim().toLowerCase();
    return options.filter((o) => {
      const key = (o.searchKey ?? o.label).toLowerCase();
      return key.includes(q);
    });
  }, [assigneeQuery, options, searchable]);

  const hasSelection = selected.length > 0;
  const visibleTokens = selectedOptions.slice(0, VISIBLE_TOKEN_CAP);
  const hiddenCount = Math.max(
    0,
    selectedOptions.length - visibleTokens.length,
  );
  const allLabels = selectedOptions.map((o) => o.label).join(", ");

  const setParam = useCallback(
    (next: string | undefined) => {
      pushFilters({ [paramKey]: next });
    },
    [paramKey, pushFilters],
  );

  function toggleToken(token: string, checked: boolean) {
    setParam(toggleFilterToken(value, token, checked));
  }

  function clearField() {
    setParam(undefined);
    if (searchable) setAssigneeQuery("");
  }

  function onListKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const root = e.currentTarget;
    const inputs = Array.from(
      root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
    );
    if (inputs.length === 0) return;
    const active = document.activeElement;
    const index = inputs.findIndex((el) => el === active);

    if (e.key === "Home") {
      e.preventDefault();
      inputs[0]?.focus();
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      inputs[inputs.length - 1]?.focus();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = index < 0 ? 0 : Math.min(inputs.length - 1, index + 1);
      inputs[next]?.focus();
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = index <= 0 ? 0 : index - 1;
      inputs[next]?.focus();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const ch = e.key.toLowerCase();
      const start = index < 0 ? 0 : index;
      const rotated = [
        ...inputs.slice(start + 1),
        ...inputs.slice(0, start + 1),
      ];
      for (const input of rotated) {
        const opt = options.find((o) => o.value === input.value);
        const key = (opt?.searchKey ?? opt?.label ?? "").toLowerCase();
        if (key.startsWith(ch)) {
          e.preventDefault();
          input.focus();
          return;
        }
      }
    }
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next && searchable) setAssigneeQuery("");
      }}
    >
      {compact ? (
        hasSelection ? (
          <div
            className="inline-flex h-7 max-w-[16rem] shrink-0 items-center gap-1 rounded-[var(--radius-control)] border border-[var(--primary)]/50 bg-[var(--primary-soft)] pl-2 pr-1 text-[12px] text-[var(--ink)] transition-colors"
            title={allLabels}
          >
            <Popover.Trigger asChild>
              <button
                ref={editButtonRef}
                type="button"
                id={fieldId}
                aria-expanded={open}
                aria-controls={listId}
                aria-label={t("issues.filterEditField", { field: fieldLabel })}
                className="inline-flex min-w-0 items-center gap-1 rounded-[var(--radius-chip)] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25"
              >
                <span className="shrink-0 text-[var(--primary)]">
                  {fieldLabel}:
                </span>
                <span className="truncate font-semibold text-[var(--ink)]">
                  {selectedOptions.length === 1
                    ? selectedOptions[0]?.label
                    : selectedOptions.length}
                </span>
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]"
                  aria-hidden
                />
              </button>
            </Popover.Trigger>
            <button
              type="button"
              onClick={clearField}
              aria-label={t("issues.filterClearField", { field: fieldLabel })}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[var(--radius-chip)] text-[var(--primary)] transition-colors hover:bg-[var(--primary)]/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25"
            >
              <X className="h-3 w-3" aria-hidden />
            </button>
          </div>
        ) : (
          <Popover.Trigger asChild>
            <button
              ref={editButtonRef}
              type="button"
              id={fieldId}
              aria-expanded={open}
              aria-controls={listId}
              aria-label={t("issues.filterFieldSummary", {
                field: fieldLabel,
                values: t("issues.filterAny"),
              })}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] px-2.5 text-[12px] font-medium text-[var(--muted)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--hover)] hover:text-[var(--ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25 [@media(pointer:coarse)]:h-10"
            >
              <span className="whitespace-nowrap">{fieldLabel}</span>
              <ChevronDown className="h-3 w-3 shrink-0 opacity-70" aria-hidden />
            </button>
          </Popover.Trigger>
        )
      ) : (
        <div
          className={cn(
            "flex w-full min-h-[var(--control-h)] min-w-0 items-center gap-1 rounded-[var(--radius-control)] border bg-[var(--surface-raised)] px-1.5 py-1 sm:max-w-[20rem]",
            hasSelection
              ? "border-[var(--primary)]"
              : "border-[var(--border-strong)]",
          )}
          title={hasSelection ? allLabels : undefined}
        >
          <span className="sr-only">{fieldLabel}</span>
          {hasSelection ? (
            <>
              <span
                aria-hidden
                className="shrink-0 pl-0.5 text-[12px] font-medium text-[var(--ink)]"
              >
                {fieldLabel}:
              </span>
              <ul className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                {visibleTokens.map((opt) => (
                  <li key={opt.value}>
                    <span className="inline-flex max-w-full items-center gap-0.5 rounded-[var(--radius-chip)] bg-[var(--selected)] py-0.5 pl-1.5 pr-0.5 text-[12px] font-medium text-[var(--ink)]">
                      <span className="truncate">{opt.label}</span>
                      <button
                        type="button"
                        className="flex h-6 min-h-6 min-w-6 shrink-0 items-center justify-center rounded-[var(--radius-chip)] text-[var(--muted)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10"
                        aria-label={t("issues.filterRemoveValue", {
                          field: fieldLabel,
                          value: opt.label,
                        })}
                        onClick={() =>
                          setParam(removeFilterToken(value, opt.value))
                        }
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </span>
                  </li>
                ))}
                {hiddenCount > 0 ? (
                  <li
                    className="text-[12px] font-medium text-[var(--ink)]"
                    aria-hidden
                  >
                    {t("issues.filterMoreSelected", { count: hiddenCount })}
                  </li>
                ) : null}
              </ul>
            </>
          ) : (
            <span
              aria-hidden
              className="min-w-0 flex-1 truncate pl-0.5 text-[13px] text-[var(--muted)]"
            >
              {fieldLabel}: {t("issues.filterAny")}
            </span>
          )}

          <Popover.Trigger asChild>
            <button
              ref={editButtonRef}
              type="button"
              id={fieldId}
              className="flex h-7 min-h-7 min-w-7 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-[var(--muted)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10"
              aria-expanded={open}
              aria-controls={listId}
              aria-label={
                hasSelection
                  ? t("issues.filterEditField", { field: fieldLabel })
                  : t("issues.filterFieldSummary", {
                      field: fieldLabel,
                      values: t("issues.filterAny"),
                    })
              }
            >
              <ChevronDown className="h-4 w-4" aria-hidden />
            </button>
          </Popover.Trigger>
        </div>
      )}

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className="z-50 w-[min(100vw-2rem,18rem)] rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-2 shadow-[var(--shadow-overlay)] outline-none"
          aria-labelledby={fieldId}
          aria-describedby={hintId}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            editButtonRef.current?.focus();
          }}
        >
          <p id={hintId} className="px-1 pb-2 text-[12px] text-[var(--muted)]">
            {t("issues.filterMatchAnyHint")}
          </p>

          {searchable ? (
            <div className="mb-2 space-y-1">
              <Input
                value={assigneeQuery}
                onChange={(e) => setAssigneeQuery(e.target.value)}
                placeholder={t("issues.filterFindAssignee")}
                aria-label={t("issues.filterFindAssignee")}
                className="h-8 min-h-8"
              />
              <p
                id={matchCountId}
                className="px-1 text-[11px] text-[var(--muted)]"
                aria-live="polite"
                aria-atomic="true"
              >
                {t("issues.filterAssigneeMatchCount", {
                  shown: filteredOptions.length,
                  total: options.length,
                })}
              </p>
            </div>
          ) : null}

          <div
            id={listId}
            role="group"
            aria-label={fieldLabel}
            className="max-h-56 overflow-y-auto overscroll-contain"
            onKeyDown={onListKeyDown}
          >
            {filteredOptions.length === 0 ? (
              <p className="px-2 py-3 text-[13px] text-[var(--muted)]">
                {t("issues.filterAny")}
              </p>
            ) : (
              <ul className="space-y-0.5">
                {filteredOptions.map((opt) => {
                  const checked = selected.includes(opt.value);
                  const inputId = `${listId}-${opt.value}`;
                  return (
                    <li key={opt.value}>
                      <label
                        htmlFor={inputId}
                        className="flex min-h-[var(--control-h)] cursor-pointer items-center gap-2 rounded-[var(--radius-control)] px-2 text-[13px] text-[var(--ink)] hover:bg-[var(--hover)]"
                      >
                        <input
                          id={inputId}
                          type="checkbox"
                          className="h-4 w-4 shrink-0 accent-[var(--primary)]"
                          checked={checked}
                          onChange={(e) =>
                            toggleToken(opt.value, e.target.checked)
                          }
                        />
                        <span className="min-w-0 flex-1">{opt.label}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="mt-2 border-t border-[var(--border)] pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-center"
              disabled={!hasSelection}
              onClick={clearField}
            >
              {t("issues.filterClearField", { field: fieldLabel })}
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
