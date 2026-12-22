import { Card } from '../ui/Card'

type EmptyStateProps = {
  onReset: () => void
}

export function EmptyState({ onReset }: EmptyStateProps) {
  return (
    <Card className="flex flex-col items-center gap-4 p-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-low text-outline">
        <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
          search_off
        </span>
      </span>
      <div className="flex max-w-md flex-col gap-1.5">
        <h2 className="font-headline text-headline-sm text-content">No matching properties found</h2>
        <p className="text-body-md text-muted">
          Try widening your price range, clearing selected amenities, or searching another locality.
        </p>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="mt-2 inline-flex items-center gap-2 rounded bg-brand px-5 py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
      >
        Reset all filters
      </button>
    </Card>
  )
}
