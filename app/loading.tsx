export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading E-TRACE workspace"
      className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] p-6 sm:p-10"
    >
      <div className="mx-auto max-w-[1280px] space-y-6 animate-pulse">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <div className="space-y-2">
            <div className="h-8 w-56 rounded-[6px] bg-[var(--bg-raised)]" />
            <div className="h-4 w-80 rounded-[4px] bg-[var(--bg-surface)]" />
          </div>
          <div className="h-7 w-32 rounded-[6px] bg-[var(--bg-raised)]" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="surface-card rounded-[8px] p-5 h-28 bg-[var(--bg-surface)]"
            />
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 surface-card rounded-[8px] h-72 bg-[var(--bg-surface)]" />
          <div className="lg:col-span-5 surface-card rounded-[8px] h-72 bg-[var(--bg-surface)]" />
        </div>
      </div>
    </div>
  );
}
