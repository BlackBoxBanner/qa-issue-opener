"use client";

import { useEffect, useState } from "react";
import { CreatableCombobox } from "@/components/ui/creatable-combobox";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/locale-provider";
import { cn } from "@/lib/utils";

type CodePartsResponse = {
  features: string[];
  pages: string[];
  nextNumber: string | null;
  previewCode: string | null;
};

type TestCaseCodeFieldsProps = {
  feature: string;
  page: string;
  onFeatureChange: (value: string) => void;
  onPageChange: (value: string) => void;
  /** When editing the same feature/page pair, keep showing the existing code. */
  existingCode?: string | null;
  keepExistingNumber?: boolean;
};

export function TestCaseCodeFields({
  feature,
  page,
  onFeatureChange,
  onPageChange,
  existingCode,
  keepExistingNumber = false,
}: TestCaseCodeFieldsProps) {
  const t = useT();
  const [features, setFeatures] = useState<string[]>([]);
  const [pages, setPages] = useState<string[]>([]);
  const [nextNumber, setNextNumber] = useState<string | null>(null);
  const [previewCode, setPreviewCode] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (feature.trim()) params.set("feature", feature.trim());
    if (page.trim()) params.set("page", page.trim());

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/test-cases/code-parts?${params.toString()}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const data = (await res.json()) as CodePartsResponse;
        setFeatures(data.features ?? []);
        setPages(data.pages ?? []);
        setNextNumber(data.nextNumber);
        setPreviewCode(data.previewCode);
      } catch {
        // ignore abort / network errors for preview
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [feature, page]);

  const displayCode =
    keepExistingNumber && existingCode
      ? existingCode
      : (previewCode ??
        (feature && page ? `${feature}-${page}-${nextNumber ?? "…"}` : null));

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "flex min-h-[3.25rem] items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5",
        )}
      >
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-medium tracking-[0.14em] text-[var(--muted)] uppercase">
            {t("testCases.codePreview")}
          </p>
          <p
            id="tc-code-preview"
            className={cn(
              "truncate font-mono text-base font-semibold tracking-tight",
              displayCode ? "text-[var(--ink)]" : "text-[var(--muted)]",
            )}
          >
            {displayCode ?? "Feature-Page-01"}
          </p>
        </div>
        {nextNumber && !keepExistingNumber ? (
          <span className="shrink-0 rounded-md bg-[var(--hover)] px-2 py-1 font-mono text-xs text-[var(--muted)]">
            #{nextNumber}
          </span>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="tc-feature" required>
            {t("testCases.featureLabel")}
          </Label>
          <CreatableCombobox
            id="tc-feature"
            value={feature}
            onChange={onFeatureChange}
            options={features}
            placeholder={t("testCases.featurePlaceholder")}
            required
            maxLength={40}
            createLabel={t("testCases.createOption")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tc-page" required>
            {t("testCases.pageLabel")}
          </Label>
          <CreatableCombobox
            id="tc-page"
            value={page}
            onChange={onPageChange}
            options={pages}
            placeholder={t("testCases.pagePlaceholder")}
            required
            maxLength={40}
            createLabel={t("testCases.createOption")}
          />
        </div>
      </div>
    </div>
  );
}
