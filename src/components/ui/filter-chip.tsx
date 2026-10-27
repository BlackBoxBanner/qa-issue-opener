"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function filterChipClass(active: boolean, dashed = false) {
  return cn(
    "inline-flex h-8 shrink-0 items-center rounded-md px-2.5 text-[12px] font-medium outline-none transition-colors duration-150 focus:outline-none focus-visible:outline-none focus-visible:ring-0 active:bg-transparent",
    active
      ? "bg-[var(--primary)] text-[var(--primary-fg)] active:bg-[var(--primary)]"
      : dashed
        ? "text-[var(--muted)] ring-1 ring-dashed ring-[var(--border)] hover:bg-transparent hover:text-[var(--ink)]"
        : "text-[var(--muted)] hover:bg-transparent hover:text-[var(--ink)]",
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
