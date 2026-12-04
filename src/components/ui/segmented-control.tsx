"use client";

import * as React from "react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { cn } from "@/lib/utils";

export const SegmentedControl = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Root
    ref={ref}
    className={cn(
      "inline-grid gap-0.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-0.5",
      className,
    )}
    {...props}
  />
));
SegmentedControl.displayName = "SegmentedControl";

export const SegmentedControlItem = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <RadioGroupPrimitive.Item
    ref={ref}
    className={cn(
      "min-h-7 rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-[13px] font-medium text-[var(--muted)] outline-none transition-colors duration-150",
      "hover:text-[var(--ink)]",
      "focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25",
      "data-[state=checked]:bg-[var(--panel)] data-[state=checked]:text-[var(--ink)] data-[state=checked]:shadow-[var(--nav-shadow)]",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    {children}
  </RadioGroupPrimitive.Item>
));
SegmentedControlItem.displayName = "SegmentedControlItem";
