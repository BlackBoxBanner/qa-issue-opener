import { cn } from "@/lib/utils";

/** Compact status chip: tinted ground, ink label, and a color dot. */
export function StatusPill({
  label,
  color,
  neutral = false,
  className,
}: {
  label: string;
  color?: string;
  neutral?: boolean;
  className?: string;
}) {
  if (neutral || !color) {
    return (
      <span
        className={cn(
          "inline-flex h-5 max-w-full items-center gap-1 rounded-[var(--radius-chip)] border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[11px] font-medium text-[var(--muted)]",
          className,
        )}
      >
        <span className="truncate">{label}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex h-5 max-w-full items-center gap-1 rounded-[var(--radius-chip)] px-1.5 text-[11px] font-medium text-[var(--ink)]",
        className,
      )}
      style={{
        backgroundColor: `color-mix(in srgb, ${color} 16%, var(--panel))`,
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 38%, transparent)`,
      }}
    >
      <span
        aria-hidden
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="truncate">{label}</span>
    </span>
  );
}
