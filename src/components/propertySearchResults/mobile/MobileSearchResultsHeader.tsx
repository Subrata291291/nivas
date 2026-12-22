import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ThemeToggle } from '../../ui/ThemeToggle'
import { MOBILE_SORT_OPTIONS, SEARCH_PAGE_MODES } from '../../../data/propertySearchResults'
import type { SearchPageMode, SearchSort } from '../../../data/propertySearchResults'
import { cx } from '../../../lib/cx'

type MobileSearchResultsHeaderProps = {
  mode: SearchPageMode
  onModeChange: (mode: SearchPageMode) => void
  location: string
  onLocationChange: (value: string) => void
  sort: SearchSort
  onSortChange: (sort: SearchSort) => void
  activeFilterCount: number
  onOpenFilters: () => void
}

export function MobileSearchResultsHeader({
  mode,
  onModeChange,
  location,
  onLocationChange,
  sort,
  onSortChange,
  activeFilterCount,
  onOpenFilters,
}: MobileSearchResultsHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface-lowest">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2" aria-label="Nivas home">
          <span className="flex h-7 w-7 items-center justify-center rounded bg-brand text-on-brand">
            <span className="material-symbols-outlined text-body-lg!" aria-hidden="true">
              apartment
            </span>
          </span>
          <span className="font-headline text-title-md! text-content">Nivas</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/m/seller/properties/new"
            className="rounded bg-brand px-3 py-1.5 font-label text-label-md text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
          >
            List property
          </Link>

          <div ref={menuRef} className="relative">
            <button
              id="mobile-results-menu-button"
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-results-menu"
              onClick={() => setMenuOpen((current) => !current)}
              className="flex h-9 w-9 items-center justify-center rounded border border-border text-content transition-colors duration-state-change hover:bg-surface-low"
            >
              <span className="material-symbols-outlined text-title-md!" aria-hidden="true">
                menu
              </span>
            </button>

            {menuOpen ? (
              <div
                id="mobile-results-menu"
                className="absolute right-0 top-full z-40 mt-2 w-48 rounded-md border border-border bg-surface-lowest p-3 shadow-ambient-hover"
              >
                <p className="mb-2 font-label text-label-sm text-muted">Appearance</p>
                <ThemeToggle />
                <Link
                  to="/"
                  onClick={() => setMenuOpen(false)}
                  className="mt-3 flex items-center gap-2 rounded border border-border px-3 py-2 font-label text-label-md text-content transition-colors duration-state-change hover:bg-surface-low"
                >
                  <span className="material-symbols-outlined text-title-md!" aria-hidden="true">
                    public
                  </span>
                  Desktop site
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-border bg-surface-low px-4 py-3">
        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Transaction type"
            className="inline-flex shrink-0 rounded border border-border bg-surface-lowest p-0.5"
          >
            {SEARCH_PAGE_MODES.map((item) => {
              const active = mode === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onModeChange(item.id)}
                  className={cx(
                    'rounded px-3 py-1 font-label text-label-md transition-colors duration-state-change',
                    active ? 'bg-brand text-on-brand' : 'text-muted hover:text-content',
                  )}
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          <div className="relative min-w-0 flex-1">
            <span
              className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-title-md! text-outline"
              aria-hidden="true"
            >
              location_on
            </span>
            <input
              id="mobile-location-search"
              type="search"
              value={location}
              aria-label="Search city or locality"
              autoComplete="off"
              onChange={(event) => onLocationChange(event.target.value)}
              className="w-full rounded border border-border bg-surface-lowest py-1.5 pl-9 pr-3 font-body text-body-md text-content"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            id="mobile-drawer-open"
            type="button"
            onClick={onOpenFilters}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-surface-lowest px-3 py-1.5 font-label text-label-md text-content transition-colors duration-state-change hover:bg-surface-low"
          >
            <span className="material-symbols-outlined text-body-lg! text-brand" aria-hidden="true">
              tune
            </span>
            <span>Filters ({activeFilterCount})</span>
          </button>

          <select
            aria-label="Sort results"
            value={sort}
            onChange={(event) => onSortChange(event.target.value as SearchSort)}
            className="h-[30px] w-[134px] rounded border border-border bg-surface-lowest px-3 font-label text-label-md leading-4 text-content"
          >
            {MOBILE_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  )
}
