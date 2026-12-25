"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/locale-provider";

export function MediaUrlsField({
  urls,
  onChange,
  required = false,
  hint,
  label,
  showPolicyHints = true,
}: {
  urls: string[];
  onChange: (urls: string[]) => void;
  required?: boolean;
  hint?: string;
  label?: string;
  showPolicyHints?: boolean;
}) {
  const t = useT();
  const rows = urls.length > 0 ? urls : [""];

  function updateAt(index: number, value: string) {
    const next = [...rows];
    next[index] = value;
    onChange(next);
  }

  function addRow() {
    onChange([...rows, ""]);
  }

  function removeAt(index: number) {
    const next = rows.filter((_, i) => i !== index);
    onChange(next.length ? next : [""]);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label required={required} optional={!required}>
          {label ?? t("issues.mediaLabel")}
        </Label>
        <Button type="button" variant="outline" size="sm" onClick={addRow}>
          <Plus className="h-3.5 w-3.5" />
          {t("issues.mediaAdd")}
        </Button>
      </div>
      {showPolicyHints ? (
        <p className="text-xs text-[var(--muted)]">
          {required
            ? t("issues.mediaRequiredHint")
            : t("issues.mediaOptionalHint")}
        </p>
      ) : null}
      <div className="space-y-2">
        {rows.map((url, index) => (
          <div key={index} className="flex gap-2">
            <Input
              type="url"
              value={url}
              onChange={(e) => updateAt(index, e.target.value)}
              placeholder={t("issues.mediaPlaceholder")}
              required={required && index === 0}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => removeAt(index)}
              disabled={rows.length === 1 && !url}
              aria-label={t("issues.mediaRemoveAria", { index: index + 1 })}
            >
              <Trash2 className="h-4 w-4 text-[var(--danger)]" />
            </Button>
          </div>
        ))}
      </div>
      {hint ? <p className="text-xs text-[var(--muted)]">{hint}</p> : null}
    </div>
  );
}

export function cleanMediaUrls(urls: string[]) {
  return [...new Set(urls.map((u) => u.trim()).filter(Boolean))];
}
