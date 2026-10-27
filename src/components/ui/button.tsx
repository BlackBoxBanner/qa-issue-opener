import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[color,opacity] duration-150 ease-out outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 active:bg-transparent disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] active:bg-[var(--primary)]",
        secondary:
          "bg-[var(--surface)] text-[var(--ink)] border border-[var(--border)] hover:bg-[var(--surface)] active:bg-[var(--surface)]",
        outline:
          "border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink)] hover:bg-[var(--surface-raised)] active:bg-[var(--surface-raised)]",
        ghost:
          "text-[var(--muted)] hover:bg-transparent hover:text-[var(--ink)] active:bg-transparent",
        danger:
          "bg-[var(--danger)] text-[var(--primary-fg)] hover:bg-[color-mix(in_srgb,var(--danger)_85%,#000)] active:bg-[var(--danger)]",
      },
      size: {
        default: "h-[var(--control-h)] min-h-[var(--control-h)] px-3.5 py-2",
        sm: "h-8 min-h-8 rounded-md px-3 text-xs [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:min-h-10",
        lg: "h-10 min-h-10 rounded-md px-5",
        icon: "h-[var(--control-h)] w-[var(--control-h)] min-h-[var(--control-h)] min-w-[var(--control-h)]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props}
    />
  ),
);
Button.displayName = "Button";
