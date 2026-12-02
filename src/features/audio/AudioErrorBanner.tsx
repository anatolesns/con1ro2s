export function AudioErrorBanner({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      Sound disabled: {error}
    </p>
  );
}
