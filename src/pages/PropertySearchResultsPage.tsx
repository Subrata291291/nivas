import { useCallback, useEffect, useState } from 'react'
import { PropertyCard } from '../components/homepage/PropertyCard'
import { EmptyState } from '../components/propertySearchResults/EmptyState'
import { MobileFilterDrawer } from '../components/propertySearchResults/MobileFilterDrawer'
import { Pagination } from '../components/propertySearchResults/Pagination'
import { ResultsSearchBar } from '../components/propertySearchResults/ResultsSearchBar'
import { SearchFilterPanel } from '../components/propertySearchResults/SearchFilterPanel'
import { SEARCH_RESULT_SORT_OPTIONS, TOTAL_VERIFIED_LISTINGS } from '../data/propertySearchResults'
import type { SearchSort } from '../data/propertySearchResults'
import { usePropertySearchResults } from '../hooks/usePropertySearchResults'

export function PropertySearchResultsPage() {
  const {
    mode,
    setMode,
    location,
    setLocation,
    filters,
    setFilters,
    sort,
    setSort,
    page,
    setPage,
    resetFilters: resetSearchFilters,
    visibleProperties,
  } = usePropertySearchResults()

  const [emptyPreview, setEmptyPreview] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Property Search & Results — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const resetFilters = useCallback(() => {
    resetSearchFilters()
    setEmptyPreview(false)
  }, [resetSearchFilters])

  const isEmpty = emptyPreview || visibleProperties.length === 0
  const resultCount = isEmpty
    ? '0 matching listings found'
    : `Showing 1–${visibleProperties.length} of ${TOTAL_VERIFIED_LISTINGS} verified listings · Exact addresses shared upon inquiry`

  const toggleEmptyPreview = () => {
    if (visibleProperties.length === 0) {
      resetFilters()
      return
    }
    setEmptyPreview((current) => !current)
  }

  return (
    <>
      <ResultsSearchBar
        mode={mode}
        onModeChange={setMode}
        location={location}
        onLocationChange={setLocation}
        onOpenFilters={() => setDrawerOpen(true)}
      />

      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <aside
            aria-label="Property filters"
            className="sticky top-36 hidden rounded-md border border-border bg-surface-lowest p-5 lg:col-span-3 lg:block"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 className="font-title text-title-md text-content">Filters</h2>
              <button
                type="button"
                onClick={resetFilters}
                className="font-label text-label-md text-brand hover:underline"
              >
                Reset all
              </button>
            </div>
            <SearchFilterPanel idPrefix="desktop" filters={filters} onChange={setFilters} />
          </aside>

          <section className="flex flex-col gap-6 lg:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h1 className="font-headline text-headline-md text-content">
                  Verified properties for sale
                </h1>
                <p className="mt-0.5 text-body-md text-muted tabular-nums">{resultCount}</p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggleEmptyPreview}
                  className="rounded border border-border bg-surface-lowest px-3 py-2 font-label text-label-md text-muted transition-colors duration-state-change hover:text-content"
                >
                  {isEmpty ? 'Show listings' : 'Preview empty state'}
                </button>

                <label className="flex items-center gap-2">
                  <span className="hidden font-label text-label-md text-muted sm:inline">
                    Sort by
                  </span>
                  <select
                    id="sort-select"
                    value={sort}
                    onChange={(event) => setSort(event.target.value as SearchSort)}
                    className="rounded border border-border bg-input px-3 py-2 font-body text-body-md text-content focus:border-brand focus:ring-1 focus:ring-brand"
                  >
                    {SEARCH_RESULT_SORT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {isEmpty ? (
              <EmptyState onReset={resetFilters} />
            ) : (
              <div
                id="results-grid"
                className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2"
              >
                {visibleProperties.map((property) => (
                  <PropertyCard
                    key={property.id}
                    property={property}
                    variant="results"
                  />
                ))}
              </div>
            )}

            {!isEmpty ? <Pagination page={page} onPageChange={setPage} /> : null}
          </section>
        </div>
      </div>

      <MobileFilterDrawer
        open={drawerOpen}
        filters={filters}
        onChange={setFilters}
        onReset={resetFilters}
        onClose={() => setDrawerOpen(false)}
      />
    </>
  )
}
