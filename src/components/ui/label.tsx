"use client";

import * as React from "react";
import { useT } from "@/i18n/locale-provider";
import { cn } from "@/lib/utils";

export function Label({
  className,
  required,
  optional,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & {
  required?: boolean;
  optional?: boolean;
}) {
  const t = useT();
  return (
    <label
      className={cn(
        "inline-flex flex-wrap items-center gap-1.5 text-sm font-medium text-[var(--ink)]",
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      {required ? (
        <span className="text-[11px] font-medium text-[var(--danger)]">
          {t("common.required")}
        </span>
      ) : null}
      {optional && !required ? (
        <span className="text-[11px] font-medium text-[var(--muted)]">
          {t("common.optional")}
        </span>
      ) : null}
    </label>
  );
}
