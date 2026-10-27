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
      "grid gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] p-1",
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
      "min-h-11 rounded-md px-3 py-2.5 text-sm font-medium text-[var(--muted)] outline-none transition-colors duration-150",
      "hover:bg-transparent hover:text-[var(--ink)]",
      "focus:outline-none focus-visible:outline-none focus-visible:ring-0",
      "active:bg-transparent",
      "data-[state=checked]:bg-[var(--surface-raised)] data-[state=checked]:text-[var(--ink)] data-[state=checked]:shadow-sm",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    {children}
  </RadioGroupPrimitive.Item>
));
SegmentedControlItem.displayName = "SegmentedControlItem";
