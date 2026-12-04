"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function filterChipClass(active: boolean, dashed = false) {
  return cn(
    "inline-flex h-7 shrink-0 items-center rounded-[var(--radius-control)] px-2 text-[12px] font-medium outline-none transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25",
    active
      ? "bg-[var(--primary)] text-[var(--primary-fg)]"
      : dashed
        ? "border border-dashed border-[var(--border-strong)] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
        : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]",
  );
}

export function surfaceClass(className?: string) {
  return cn(
    "rounded-md border border-[var(--border)] bg-[var(--surface-raised)]",
    className,
  );
}

type ChipCommon = {
  active?: boolean;
  dashed?: boolean;
  className?: string;
  children: React.ReactNode;
};

export function FilterChipButton({
  active = false,
  dashed = false,
  className,
  children,
  ...props
}: ChipCommon & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(filterChipClass(active, dashed), className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function FilterChipLink({
  href,
  active = false,
  dashed = false,
  className,
  children,
  prefetch,
}: ChipCommon & {
  href: string;
  prefetch?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={cn(filterChipClass(active, dashed), className)}
    >
      {children}
    </Link>
  );
}
