import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] text-[13px] font-medium transition-[color,background-color,border-color,opacity] duration-150 ease-out outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--panel)] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] active:bg-[var(--primary)]",
        secondary:
          "border border-[var(--border)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--hover)] active:bg-[var(--panel)]",
        outline:
          "border border-[var(--border-strong)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--hover)] active:bg-[var(--panel)]",
        ghost:
          "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] active:bg-transparent",
        danger:
          "bg-[var(--danger)] text-white hover:bg-[color-mix(in_srgb,var(--danger)_88%,#000)] active:bg-[var(--danger)]",
      },
      size: {
        default: "h-[var(--control-h)] min-h-[var(--control-h)] px-3 py-1",
        sm: "h-7 min-h-7 px-2.5 text-xs [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:min-h-10",
        lg: "h-9 min-h-9 px-4 text-sm",
        icon: "h-[var(--control-h)] w-[var(--control-h)] min-h-[var(--control-h)] min-w-[var(--control-h)] p-0",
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