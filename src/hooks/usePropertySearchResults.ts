import { useCallback, useMemo, useState } from 'react'
import {
  INITIAL_LOCATION,
  INITIAL_SEARCH_FILTERS,
  SEARCH_RESULT_PROPERTIES,
} from '../data/propertySearchResults'
import type {
  SearchFilters,
  SearchPageMode,
  SearchResultProperty,
  SearchSort,
} from '../data/propertySearchResults'

type UsePropertySearchResultsOptions = {
  initialFilters?: SearchFilters
  initialLocation?: string
}

export function usePropertySearchResults({
  initialFilters = INITIAL_SEARCH_FILTERS,
  initialLocation = INITIAL_LOCATION,
}: UsePropertySearchResultsOptions = {}) {
  const [mode, setMode] = useState<SearchPageMode>('buy')
  const [location, setLocation] = useState(initialLocation)
  const [filters, setFilters] = useState<SearchFilters>(initialFilters)
  const [sort, setSort] = useState<SearchSort>('relevance')
  const [page, setPage] = useState(1)

  const resetFilters = useCallback(() => {
    setFilters(initialFilters)
    setPage(1)
  }, [initialFilters])

  const visibleProperties = useMemo<readonly SearchResultProperty[]>(() => {
    const matches = SEARCH_RESULT_PROPERTIES.filter((property) => {
      if (!filters.propertyTypes.includes(property.propertyType)) return false

      if (filters.priceRange === 'under-3' && property.priceValue >= 350) return false
      if (filters.priceRange === '3-to-5' && (property.priceValue < 350 || property.priceValue > 550)) {
        return false
      }
      if (filters.priceRange === 'above-5' && property.priceValue <= 550) return false

      if (filters.bhk === '4' && property.bhk < 4) return false
      if (filters.bhk !== 'all' && filters.bhk !== '4' && property.bhk !== Number(filters.bhk)) {
        return false
      }

      const minArea = Number(filters.area)
      if (minArea > 0 && property.area < minArea) return false

      return filters.amenities.every((amenity) => property.amenities.includes(amenity))
    })

    if (sort === 'price-asc') return [...matches].sort((a, b) => a.priceValue - b.priceValue)
    if (sort === 'price-desc') return [...matches].sort((a, b) => b.priceValue - a.priceValue)
    if (sort === 'area-desc') return [...matches].sort((a, b) => b.area - a.area)
    return matches
  }, [filters, sort])

  return {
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
    resetFilters,
    visibleProperties,
  }
}
