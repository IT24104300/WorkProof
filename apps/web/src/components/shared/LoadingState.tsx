/**
 * Loading state (spec §10): skeleton rows plus text for screen readers.
 * The pulse animation stops for users who prefer reduced motion (globals.css).
 */
export function LoadingState({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-3">
      <span className="sr-only">{label}</span>
      <div aria-hidden className="h-7 w-48 animate-pulse rounded-md bg-muted" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden className="h-14 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
