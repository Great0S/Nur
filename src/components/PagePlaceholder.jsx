export function PagePlaceholder({ title, note }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-6 text-center">
      <div className="h-12 w-12 animate-pulse rounded-full border border-border bg-muted" />
      <h1 className="mt-6 font-display text-2xl font-light tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{note}</p>
    </div>
  );
}