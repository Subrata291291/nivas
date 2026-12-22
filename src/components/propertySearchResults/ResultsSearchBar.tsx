import { useEffect, useRef, useState } from 'react'
import {
  SEARCH_PAGE_MODES,
  SEARCH_RESULT_LOCATIONS,
} from '../../data/propertySearchResults'
import type { SearchPageMode } from '../../data/propertySearchResults'
import { cx } from '../../lib/cx'

type ResultsSearchBarProps = {
  mode: SearchPageMode
  onModeChange: (mode: SearchPageMode) => void
  location: string
  onLocationChange: (value: string) => void
  onOpenFilters: () => void
}

export function ResultsSearchBar({
  mode,
  onModeChange,
  location,
  onLocationChange,
  onOpenFilters,
}: ResultsSearchBarProps) {
  const [autocompleteOpen, setAutocompleteOpen] = useState(false)
  const searchAreaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!autocompleteOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (!searchAreaRef.current?.contains(event.target as Node)) {
        setAutocompleteOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [autocompleteOpen])

  return (
    <div className="sticky top-18 z-20 border-t border-border bg-surface-low">
      <form
        id="property-results-search-form"
        onSubmit={(event) => {
          event.preventDefault()
          setAutocompleteOpen(false)
        }}
        className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-8"
      >
        <div
          role="tablist"
          aria-label="Transaction type"
          className="inline-flex rounded border border-border bg-surface-lowest p-1"
        >
          {SEARCH_PAGE_MODES.map((item) => {
            const active = mode === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="property-results-search-form"
                onClick={() => onModeChange(item.id)}
                className={cx(
                  'rounded px-3.5 py-1.5 font-label text-label-md transition-colors duration-state-change',
                  active ? 'bg-brand text-on-brand' : 'text-muted hover:text-content',
                )}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div
          ref={searchAreaRef}
          className="relative min-w-[240px] flex-1"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setAutocompleteOpen(false)
          }}
        >
          <span
            className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-title-md text-outline"
            aria-hidden="true"
          >
            location_on
          </span>
          <input
            id="location-search-input"
            type="search"
            value={location}
            placeholder="Search city, locality, or landmark..."
            aria-label="Search city or locality"
            aria-expanded={autocompleteOpen}
            aria-controls="location-autocomplete"
            autoComplete="off"
            onFocus={() => setAutocompleteOpen(true)}
            onChange={(event) => onLocationChange(event.target.value)}
            className="w-full rounded border border-border bg-input py-2 pl-10 pr-4 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand"
          />

          {autocompleteOpen ? (
            <div
              id="location-autocomplete"
              className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-md border border-border bg-dropdown shadow-ambient-hover"
            >
              <div className="flex items-center justify-between border-b border-border bg-surface-low px-3.5 py-2">
                <span className="font-label text-label-md text-muted">Suggested localities</span>
                <span className="text-body-sm text-outline">India launch cities</span>
              </div>
              <ul role="listbox" aria-label="Suggested localities" className="divide-y divide-border">
                {SEARCH_RESULT_LOCATIONS.map((option) => (
                  <li key={option.label}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={location === option.label}
                      onClick={() => {
                        onLocationChange(option.label)
                        setAutocompleteOpen(false)
                      }}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors duration-state-change hover:bg-surface-low"
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className="material-symbols-outlined text-title-md text-brand"
                          aria-hidden="true"
                        >
                          location_on
                        </span>
                        <span className="text-body-md text-content">{option.label}</span>
                      </span>
                      <span className="text-label-md text-muted tabular-nums">
                        {option.listings} listings
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <button
          id="open-mobile-filters"
          type="button"
          onClick={onOpenFilters}
          className="inline-flex items-center gap-2 rounded border border-border bg-surface-lowest px-3.5 py-2 font-label text-label-lg text-content transition-colors duration-state-change hover:bg-surface-container lg:hidden"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            tune
          </span>
          <span>Filters</span>
        </button>

        <button
          id="search-submit-btn"
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded bg-brand px-5 py-2 text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            search
          </span>
          <span className="font-label text-label-lg">Search</span>
        </button>
      </form>
    </div>
  )
}
