import { useEffect } from 'react'
import { TOTAL_VERIFIED_LISTINGS } from '../../data/propertySearchResults'
import type { SearchFilters } from '../../data/propertySearchResults'
import { SearchFilterPanel } from './SearchFilterPanel'

type MobileFilterDrawerProps = {
  open: boolean
  filters: SearchFilters
  onChange: (filters: SearchFilters) => void
  onReset: () => void
  onClose: () => void
}

export function MobileFilterDrawer({
  open,
  filters,
  onChange,
  onReset,
  onClose,
}: MobileFilterDrawerProps) {
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-content/40"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filter properties"
        className="flex min-h-screen w-full max-w-sm flex-col bg-surface-lowest shadow-ambient-hover"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-title text-title-lg text-content">Filters</h2>
          <button
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors duration-state-change hover:bg-surface-low hover:text-content"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-5">
          <SearchFilterPanel idPrefix="drawer" filters={filters} onChange={onChange} />
        </div>

        <div className="flex items-center gap-3 border-t border-border p-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded bg-brand py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
          >
            Show {TOTAL_VERIFIED_LISTINGS} properties
          </button>
          <button
            type="button"
            onClick={onReset}
            className="rounded border border-border px-3 py-2.5 font-label text-label-md text-muted transition-colors duration-state-change hover:text-content"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  )
}
