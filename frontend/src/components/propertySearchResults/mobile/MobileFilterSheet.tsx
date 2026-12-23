import { useEffect } from 'react'
import {
  MOBILE_BHK_OPTIONS,
  MOBILE_PRICE_OPTIONS,
  MOBILE_PROPERTY_TYPE_OPTIONS,
  SEARCH_RESULT_AMENITIES,
  TOTAL_VERIFIED_LISTINGS,
} from '../../../data/propertySearchResults'
import type {
  SearchAmenity,
  SearchBhk,
  SearchFilters,
  SearchPriceRange,
  SearchPropertyType,
} from '../../../data/propertySearchResults'
import { cx } from '../../../lib/cx'

type MobileFilterSheetProps = {
  open: boolean
  filters: SearchFilters
  displayedPropertyTypes: readonly SearchPropertyType[]
  displayedBhk: SearchBhk
  onTogglePropertyType: (value: SearchPropertyType) => void
  onBhkChange: (value: SearchBhk) => void
  onPriceRangeChange: (value: SearchPriceRange) => void
  onToggleAmenity: (value: SearchAmenity) => void
  onReset: () => void
  onClose: () => void
}

const MOBILE_AMENITIES = SEARCH_RESULT_AMENITIES.slice(0, 2)

export function MobileFilterSheet({
  open,
  filters,
  displayedPropertyTypes,
  displayedBhk,
  onTogglePropertyType,
  onBhkChange,
  onPriceRangeChange,
  onToggleAmenity,
  onReset,
  onClose,
}: MobileFilterSheetProps) {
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
      className="fixed inset-0 z-50 flex flex-col justify-end bg-content/40"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filter properties"
        className="flex max-h-[751px] flex-col rounded-t-lg border-t border-border bg-surface-lowest"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <h2 className="font-title text-title-md text-content">Filter properties</h2>
          <button
            id="mobile-drawer-close"
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors duration-state-change hover:bg-surface-low hover:text-content"
          >
            <span className="material-symbols-outlined text-title-md!" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto p-4">
          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-content">Property type</span>
            <div className="flex flex-wrap gap-2">
              {MOBILE_PROPERTY_TYPE_OPTIONS.map((option) => {
                const active = displayedPropertyTypes.includes(option.value)
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onTogglePropertyType(option.value)}
                    className={cx(
                      'rounded-full px-3 py-1.5 font-label text-label-md transition-colors duration-state-change',
                      active
                        ? 'bg-brand text-on-brand'
                        : 'border border-border bg-surface-low text-content hover:border-brand',
                    )}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-content">Bedrooms</span>
            <div className="flex flex-wrap gap-2">
              {MOBILE_BHK_OPTIONS.map((option) => {
                const active = displayedBhk === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onBhkChange(option.value)}
                    className={cx(
                      'rounded-full px-3 py-1.5 font-label text-label-md transition-colors duration-state-change',
                      active
                        ? 'bg-brand text-on-brand'
                        : 'border border-border bg-surface-low text-content hover:border-brand',
                    )}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="mobile-price-range" className="font-label text-label-md text-content">
              Price range
            </label>
            <select
              id="mobile-price-range"
              value={filters.priceRange === '3-to-5' ? 'all' : filters.priceRange}
              onChange={(event) => onPriceRangeChange(event.target.value as SearchPriceRange)}
              className="w-full rounded border border-border bg-surface-lowest px-3 py-2 font-body text-body-md text-content"
            >
              {MOBILE_PRICE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-content">Amenities</span>
            {MOBILE_AMENITIES.map((amenity) => (
              <label
                key={amenity.value}
                className="flex items-center gap-2 text-body-md text-muted"
              >
                <input
                  type="checkbox"
                  checked={filters.amenities.includes(amenity.value)}
                  onChange={() => onToggleAmenity(amenity.value)}
                  className="rounded border-outline text-brand accent-brand focus:ring-brand"
                />
                <span>{amenity.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-border p-4">
          <button
            id="mobile-drawer-apply"
            type="button"
            onClick={onClose}
            className="flex-1 rounded bg-brand py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
          >
            Show {TOTAL_VERIFIED_LISTINGS} listings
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
