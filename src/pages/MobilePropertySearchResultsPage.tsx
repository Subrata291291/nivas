import { useCallback, useEffect, useState } from 'react'
import { PropertyCard } from '../components/homepage/PropertyCard'
import { MobileFilterSheet } from '../components/propertySearchResults/mobile/MobileFilterSheet'
import { MobilePagination } from '../components/propertySearchResults/mobile/MobilePagination'
import { MobileSearchResultsHeader } from '../components/propertySearchResults/mobile/MobileSearchResultsHeader'
import {
  INITIAL_MOBILE_CHIP_SELECTION,
  INITIAL_MOBILE_LOCATION,
  INITIAL_MOBILE_SEARCH_FILTERS,
  MOBILE_PROPERTY_TYPE_OPTIONS,
  TOTAL_VERIFIED_LISTINGS,
} from '../data/propertySearchResults'
import type {
  SearchAmenity,
  SearchBhk,
  SearchPriceRange,
  SearchPropertyType,
} from '../data/propertySearchResults'
import { usePropertySearchResults } from '../hooks/usePropertySearchResults'

export function MobilePropertySearchResultsPage() {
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
  } = usePropertySearchResults({
    initialFilters: INITIAL_MOBILE_SEARCH_FILTERS,
    initialLocation: INITIAL_MOBILE_LOCATION,
  })

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [chipsCustomized, setChipsCustomized] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Property Search (Mobile) — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  const resetFilters = useCallback(() => {
    resetSearchFilters()
    setChipsCustomized(true)
  }, [resetSearchFilters])

  // The source screenshot preselects Apartment and 3 BHK chips. Once the user
  // touches any chip, indicators come entirely from the shared SearchFilters.
  const displayedPropertyTypes = chipsCustomized
    ? filters.propertyTypes
    : INITIAL_MOBILE_CHIP_SELECTION.propertyTypes
  const displayedBhk = chipsCustomized ? filters.bhk : INITIAL_MOBILE_CHIP_SELECTION.bhk

  const activeFilterCount =
    Number(displayedPropertyTypes.length > 0) +
    Number(displayedBhk !== 'all') +
    Number(filters.priceRange !== 'all') +
    Number(filters.amenities.length > 0)

  const togglePropertyType = (value: SearchPropertyType) => {
    setChipsCustomized(true)
    const next = displayedPropertyTypes.includes(value)
      ? displayedPropertyTypes.filter((type) => type !== value)
      : [...displayedPropertyTypes, value]
    const mobileOrder = MOBILE_PROPERTY_TYPE_OPTIONS.map((option) => option.value)

    setFilters({
      ...filters,
      propertyTypes: [
        ...mobileOrder.filter((type) => next.includes(type)),
        ...next.filter((type) => !mobileOrder.includes(type)),
      ],
    })
  }

  const changeBhk = (value: SearchBhk) => {
    setChipsCustomized(true)
    setFilters({ ...filters, bhk: displayedBhk === value ? 'all' : value })
  }

  const changePriceRange = (value: SearchPriceRange) => {
    setFilters({ ...filters, priceRange: value })
  }

  const toggleAmenity = (value: SearchAmenity) => {
    setFilters({
      ...filters,
      amenities: filters.amenities.includes(value)
        ? filters.amenities.filter((amenity) => amenity !== value)
        : [...filters.amenities, value],
    })
  }

  const mobileProperties = visibleProperties.slice(0, 2)

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-surface text-content">
      <MobileSearchResultsHeader
        mode={mode}
        onModeChange={setMode}
        location={location}
        onLocationChange={setLocation}
        sort={sort}
        onSortChange={setSort}
        activeFilterCount={activeFilterCount}
        onOpenFilters={() => setDrawerOpen(true)}
      />

      <main className="flex flex-1 flex-col gap-5 px-4 py-5">
        <div>
          <h1 className="font-headline text-headline-lg-mobile text-content">
            Properties in Mumbai
          </h1>
          <p className="mt-0.5 text-body-sm text-muted tabular-nums">
            {TOTAL_VERIFIED_LISTINGS} verified listings · Addresses gated for privacy
          </p>
        </div>

        {mobileProperties.length > 0 ? (
          <div className="grid grid-cols-1 gap-4">
            {mobileProperties.map((property) => (
              <PropertyCard key={property.id} property={property} variant="results-mobile" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-surface-lowest p-6 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-low text-outline">
              <span className="material-symbols-outlined text-title-md!" aria-hidden="true">
                search_off
              </span>
            </span>
            <p className="text-body-md text-muted">No matching properties found.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="rounded bg-brand px-4 py-2 font-label text-label-md text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
            >
              Reset filters
            </button>
          </div>
        )}

        <MobilePagination page={page} onPageChange={setPage} />
      </main>

      <MobileFilterSheet
        open={drawerOpen}
        filters={filters}
        displayedPropertyTypes={displayedPropertyTypes}
        displayedBhk={displayedBhk}
        onTogglePropertyType={togglePropertyType}
        onBhkChange={changeBhk}
        onPriceRangeChange={changePriceRange}
        onToggleAmenity={toggleAmenity}
        onReset={resetFilters}
        onClose={closeDrawer}
      />
    </div>
  )
}
