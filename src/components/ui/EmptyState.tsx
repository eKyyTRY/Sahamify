export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-card px-5 py-8 text-center">
      <p className="text-sm font-medium text-fg">{title}</p>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-muted">{description}</p>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
