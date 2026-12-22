import { SEARCH_RESULTS_LAST_PAGE } from '../../data/propertySearchResults'
import { cx } from '../../lib/cx'

type PaginationProps = {
  page: number
  onPageChange: (page: number) => void
}

const PAGE_OPTIONS = [1, 2, 3, 7] as const
const LAST_PAGE = SEARCH_RESULTS_LAST_PAGE

export function Pagination({ page, onPageChange }: PaginationProps) {
  return (
    <nav
      aria-label="Search results pagination"
      className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4"
    >
      <span className="text-body-sm text-muted tabular-nums">Page {page} of {LAST_PAGE}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page === 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="inline-flex items-center gap-1 rounded border border-border bg-surface-low px-3 py-1.5 font-label text-label-md text-muted transition-colors duration-state-change hover:text-content disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            chevron_left
          </span>
          <span>Previous</span>
        </button>

        {PAGE_OPTIONS.map((option) => {
          const current = page === option
          return (
            <button
              key={option}
              type="button"
              aria-current={current ? 'page' : undefined}
              aria-label={`Go to page ${option}`}
              onClick={() => onPageChange(option)}
              className={cx(
                'h-9 w-9 rounded font-label text-label-md tabular-nums transition-colors duration-state-change',
                current
                  ? 'bg-brand text-on-brand'
                  : 'border border-border bg-surface-lowest text-content hover:bg-surface-low',
              )}
            >
              {option}
            </button>
          )
        })}

        <span className="px-1.5 text-body-sm text-muted">…</span>

        <button
          type="button"
          disabled={page === LAST_PAGE}
          onClick={() => onPageChange(Math.min(LAST_PAGE, page + 1))}
          className="inline-flex items-center gap-1 rounded border border-border bg-surface-lowest px-3 py-1.5 font-label text-label-md text-content transition-colors duration-state-change hover:bg-surface-low disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>Next</span>
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            chevron_right
          </span>
        </button>
      </div>
    </nav>
  )
}
