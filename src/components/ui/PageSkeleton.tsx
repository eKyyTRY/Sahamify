export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat data pasar...</span>
      <div className="h-8 w-56 rounded bg-soft" />
      <div className="h-28 w-full rounded-lg border border-line bg-card" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-56 rounded-lg border border-line bg-card" />
        <div className="h-56 rounded-lg border border-line bg-card" />
        <div className="h-56 rounded-lg border border-line bg-card" />
        <div className="h-56 rounded-lg border border-line bg-card" />
      </div>
    </div>
  );
}
