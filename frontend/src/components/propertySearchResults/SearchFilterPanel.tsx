import {
  SEARCH_RESULT_AMENITIES,
  SEARCH_RESULT_AREA_OPTIONS,
  SEARCH_RESULT_BHK_OPTIONS,
  SEARCH_RESULT_PRICE_RANGES,
  SEARCH_RESULT_PROPERTY_TYPES,
} from '../../data/propertySearchResults'
import type {
  SearchAmenity,
  SearchBhk,
  SearchFilters,
  SearchPriceRange,
  SearchPropertyType,
} from '../../data/propertySearchResults'
import { cx } from '../../lib/cx'

type SearchFilterPanelProps = {
  filters: SearchFilters
  onChange: (filters: SearchFilters) => void
  idPrefix: string
}

export function SearchFilterPanel({ filters, onChange, idPrefix }: SearchFilterPanelProps) {
  const togglePropertyType = (value: SearchPropertyType) => {
    const next = filters.propertyTypes.includes(value)
      ? filters.propertyTypes.filter((type) => type !== value)
      : [...filters.propertyTypes, value]
    onChange({
      ...filters,
      propertyTypes: SEARCH_RESULT_PROPERTY_TYPES.filter((type) => next.includes(type)),
    })
  }

  const toggleAmenity = (value: SearchAmenity) => {
    onChange({
      ...filters,
      amenities: filters.amenities.includes(value)
        ? filters.amenities.filter((amenity) => amenity !== value)
        : [...filters.amenities, value],
    })
  }

  return (
    <div className="flex flex-col gap-6 pt-5">
      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-1 font-label text-label-lg text-content">Property type</legend>
        {SEARCH_RESULT_PROPERTY_TYPES.map((type) => (
          <label
            key={type}
            className="flex cursor-pointer items-center gap-2.5 text-body-md text-muted"
          >
            <input
              type="checkbox"
              checked={filters.propertyTypes.includes(type)}
              onChange={() => togglePropertyType(type)}
              className="rounded border-outline text-brand accent-brand focus:ring-brand"
            />
            <span>{type}</span>
          </label>
        ))}
      </fieldset>

      <div className="h-px bg-border" />

      <div className="flex flex-col gap-2.5">
        <label
          htmlFor={`price-range-select-${idPrefix}`}
          className="font-label text-label-lg text-content"
        >
          Price range
        </label>
        <select
          id={`price-range-select-${idPrefix}`}
          value={filters.priceRange}
          onChange={(event) =>
            onChange({ ...filters, priceRange: event.target.value as SearchPriceRange })
          }
          className="w-full rounded border border-border bg-input px-3 py-2 font-body text-body-md text-content focus:border-brand focus:ring-1 focus:ring-brand"
        >
          {SEARCH_RESULT_PRICE_RANGES.map((range) => (
            <option key={range.value} value={range.value}>
              {range.label}
            </option>
          ))}
        </select>
      </div>

      <div className="h-px bg-border" />

      <div className="flex flex-col gap-2.5">
        <span className="font-label text-label-lg text-content">Bedrooms</span>
        <div className="flex flex-wrap gap-2">
          {SEARCH_RESULT_BHK_OPTIONS.map((option) => {
            const active = filters.bhk === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...filters, bhk: option.value as SearchBhk })}
                className={cx(
                  'rounded-full px-3 py-1.5 font-label text-label-md transition-colors duration-state-change',
                  active
                    ? 'bg-brand text-on-brand'
                    : 'border border-border bg-surface-low text-muted hover:border-brand',
                )}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="h-px bg-border" />

      <div className="flex flex-col gap-2.5">
        <label
          htmlFor={`area-filter-select-${idPrefix}`}
          className="font-label text-label-lg text-content"
        >
          Carpet area (sq. ft.)
        </label>
        <select
          id={`area-filter-select-${idPrefix}`}
          value={filters.area}
          onChange={(event) => onChange({ ...filters, area: event.target.value })}
          className="w-full rounded border border-border bg-input px-3 py-2 font-body text-body-md text-content focus:border-brand focus:ring-1 focus:ring-brand"
        >
          {SEARCH_RESULT_AREA_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="h-px bg-border" />

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-1 font-label text-label-lg text-content">Amenities</legend>
        {SEARCH_RESULT_AMENITIES.map((amenity) => (
          <label
            key={amenity.value}
            className="flex cursor-pointer items-center gap-2.5 text-body-md text-muted"
          >
            <input
              type="checkbox"
              checked={filters.amenities.includes(amenity.value)}
              onChange={() => toggleAmenity(amenity.value)}
              className="rounded border-outline text-brand accent-brand focus:ring-brand"
            />
            <span>{amenity.label}</span>
          </label>
        ))}
      </fieldset>
    </div>
  )
}
