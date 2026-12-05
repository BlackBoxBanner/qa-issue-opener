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
      <div className="-mx-3 overflow-hidden border-y border-[var(--border)] sm:-mx-5 lg:-mx-6">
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
        <div className="space-y-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-raised)] p-4">
          <div className="h-4 w-full animate-pulse rounded bg-[var(--surface)]" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-[var(--surface)]" />
          <div className="h-4 w-4/6 animate-pulse rounded bg-[var(--surface)]" />
          <div className="mt-6 h-40 animate-pulse rounded-[var(--radius-control)] bg-[var(--surface)]" />
        </div>
        <div className="space-y-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-raised)] p-4">
          <div className="h-4 w-24 animate-pulse rounded bg-[var(--surface)]" />
          <div className="h-9 w-full animate-pulse rounded bg-[var(--surface)]" />
          <div className="h-9 w-full animate-pulse rounded bg-[var(--surface)]" />
        </div>
      </div>
    </div>
  );
}

export function HistoryLoading() {
  return (
    <section
      className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-raised)]"
      aria-busy="true"
      aria-label="Loading activity"
    >
      <div className="border-b border-[var(--border)] px-5 py-3">
        <div className="h-4 w-24 animate-pulse rounded bg-[var(--surface)]" />
        <div className="mt-2 h-3 w-40 animate-pulse rounded bg-[var(--surface)]" />
      </div>
      <div className="space-y-4 px-5 py-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex gap-3">
            <div className="mt-1 h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[var(--surface)]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--surface)]" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--surface)]" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ChatLoading() {
  return (
    <div
      className="flex h-[min(28rem,calc(100dvh-12rem))] min-h-[18rem] flex-col overflow-hidden rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-raised)]"
      aria-busy="true"
      aria-label="Loading chat"
    >
      <div className="border-b border-[var(--border)] px-4 py-3">
        <div className="h-4 w-24 animate-pulse rounded bg-[var(--surface)]" />
        <div className="mt-2 h-3 w-40 animate-pulse rounded bg-[var(--surface)]" />
      </div>
      <div className="flex-1 space-y-3 px-4 py-3">
        <div className="ml-auto h-16 w-2/3 animate-pulse rounded-[var(--radius-control)] bg-[var(--surface)]" />
        <div className="h-16 w-2/3 animate-pulse rounded-[var(--radius-control)] bg-[var(--surface)]" />
        <div className="ml-auto h-12 w-1/2 animate-pulse rounded-[var(--radius-control)] bg-[var(--surface)]" />
      </div>
      <div className="border-t border-[var(--border)] p-3">
        <div className="h-11 w-full animate-pulse rounded-md bg-[var(--surface)]" />
      </div>
    </div>
  );
}
