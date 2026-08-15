import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[background-color,color,box-shadow,opacity] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]",
        secondary:
          "bg-[var(--surface)] text-[var(--ink)] border border-[var(--border)] hover:opacity-90",
        outline:
          "border border-[var(--border-strong)] bg-[var(--surface-raised)] text-[var(--ink)] hover:bg-[var(--surface)]",
        ghost: "text-[var(--ink)] hover:bg-[var(--surface)]",
        danger: "bg-[var(--danger)] text-white hover:opacity-90",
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
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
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
