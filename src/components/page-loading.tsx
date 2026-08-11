export function PageLoading({
  label = "Loading…",
  rows = 5,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label={label}>
      <div className="space-y-2">
        <div className="h-8 w-48 animate-pulse rounded-md bg-[var(--surface)]" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded-md bg-[var(--surface)]" />
      </div>
      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3 last:border-b-0"
          >
            <div className="h-4 flex-1 animate-pulse rounded bg-[var(--surface)]" />
            <div className="hidden h-4 w-20 animate-pulse rounded bg-[var(--surface)] sm:block" />
            <div className="hidden h-4 w-24 animate-pulse rounded bg-[var(--surface)] md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DetailLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading issue">
      <div className="space-y-2">
        <div className="h-8 w-2/3 max-w-lg animate-pulse rounded-md bg-[var(--surface)]" />
        <div className="h-4 w-40 animate-pulse rounded-md bg-[var(--surface)]" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-white p-4">
          <div className="h-4 w-full animate-pulse rounded bg-[var(--surface)]" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-[var(--surface)]" />
          <div className="h-4 w-4/6 animate-pulse rounded bg-[var(--surface)]" />
          <div className="mt-6 h-40 animate-pulse rounded-lg bg-[var(--surface)]" />
        </div>
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-white p-4">
          <div className="h-4 w-24 animate-pulse rounded bg-[var(--surface)]" />
          <div className="h-9 w-full animate-pulse rounded bg-[var(--surface)]" />
          <div className="h-9 w-full animate-pulse rounded bg-[var(--surface)]" />
        </div>
      </div>
    </div>
  );
}
