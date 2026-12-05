"use client";

import * as React from "react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { cn } from "@/lib/utils";

export const ChoiceTileGroup = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Root
    ref={ref}
    className={cn("grid gap-2 sm:grid-cols-2 lg:grid-cols-3", className)}
    {...props}
  />
));
ChoiceTileGroup.displayName = "ChoiceTileGroup";

export const ChoiceTile = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item> & {
    title: string;
    description?: string;
  }
>(({ className, title, description, ...props }, ref) => (
  <RadioGroupPrimitive.Item
    ref={ref}
    className={cn(
      "rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-3 text-left outline-none transition-colors duration-150",
      "hover:border-[var(--border)] hover:bg-[var(--surface-raised)]",
      "focus:outline-none focus-visible:outline-none focus-visible:ring-0",
      "active:bg-[var(--surface-raised)]",
      "data-[state=checked]:border-[var(--primary)] data-[state=checked]:bg-[color-mix(in_srgb,var(--primary)_8%,var(--panel))]",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    <span className="block text-sm font-medium text-[var(--ink)]">{title}</span>
    {description ? (
      <span className="mt-1 block text-xs text-[var(--muted)]">
        {description}
      </span>
    ) : null}
  </RadioGroupPrimitive.Item>
));
ChoiceTile.displayName = "ChoiceTile";
