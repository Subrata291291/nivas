import { SEARCH_RESULTS_LAST_PAGE } from '../../../data/propertySearchResults'

type MobilePaginationProps = {
  page: number
  onPageChange: (page: number) => void
}

export function MobilePagination({ page, onPageChange }: MobilePaginationProps) {
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between border-t border-border pb-4 pt-2"
    >
      <button
        type="button"
        disabled={page === 1}
        onClick={() => onPageChange(Math.max(1, page - 1))}
        className="rounded border border-border bg-surface-low px-3 py-1.5 font-label text-label-md text-muted transition-colors duration-state-change hover:text-content disabled:cursor-not-allowed disabled:opacity-60"
      >
        Previous
      </button>
      <span className="text-body-sm text-muted tabular-nums">
        Page {page} of {SEARCH_RESULTS_LAST_PAGE}
      </span>
      <button
        type="button"
        disabled={page === SEARCH_RESULTS_LAST_PAGE}
        onClick={() => onPageChange(Math.min(SEARCH_RESULTS_LAST_PAGE, page + 1))}
        className="rounded border border-border bg-surface-lowest px-3 py-1.5 font-label text-label-md text-content transition-colors duration-state-change hover:bg-surface-low disabled:cursor-not-allowed disabled:opacity-60"
      >
        Next
      </button>
    </nav>
  )
}
