import type { PropertyCardData } from './homepage'
import { PROPERTY_IMAGES } from './images'

export type SearchPageMode = 'buy' | 'rent'
export type SearchPropertyType =
  | 'Apartment'
  | 'Independent Villa'
  | 'Penthouse'
  | 'Commercial Office'
export type SearchPriceRange = 'all' | 'under-3' | '3-to-5' | 'above-5'
export type SearchBhk = 'all' | '2' | '3' | '4'
export type SearchAmenity = 'parking' | 'security' | 'clubhouse' | 'vastu'
export type SearchSort = 'relevance' | 'price-asc' | 'price-desc' | 'area-desc'

export type SearchFilters = {
  propertyTypes: SearchPropertyType[]
  priceRange: SearchPriceRange
  bhk: SearchBhk
  area: string
  amenities: SearchAmenity[]
}

export type SearchResultProperty = PropertyCardData & {
  propertyType: Exclude<SearchPropertyType, 'Commercial Office'>
  bhk: 3 | 4
  priceValue: number
  area: number
  description: string
  mobileDescription?: string
  mobileImageAlt?: string
  amenities: readonly SearchAmenity[]
}

export const TOTAL_VERIFIED_LISTINGS = 42
export const SEARCH_RESULTS_LAST_PAGE = 7
export const INITIAL_LOCATION = 'Mumbai, Bengaluru'

export const SEARCH_PAGE_MODES: ReadonlyArray<{ id: SearchPageMode; label: string }> = [
  { id: 'buy', label: 'Buy' },
  { id: 'rent', label: 'Rent' },
]

export const SEARCH_RESULT_LOCATIONS = [
  { label: 'Bandra West, Mumbai', listings: 184 },
  { label: 'Indiranagar, Bengaluru', listings: 142 },
  { label: 'DLF Phase 5, Gurugram', listings: 96 },
  { label: 'Koregaon Park, Pune', listings: 78 },
] as const

export const SEARCH_RESULT_PROPERTY_TYPES: readonly SearchPropertyType[] = [
  'Apartment',
  'Independent Villa',
  'Penthouse',
  'Commercial Office',
]

export const INITIAL_SEARCH_FILTERS: SearchFilters = {
  propertyTypes: ['Apartment', 'Independent Villa', 'Penthouse'],
  priceRange: 'all',
  bhk: 'all',
  area: '0',
  amenities: [],
}

export const INITIAL_MOBILE_LOCATION = 'Bandra West, Mumbai'

/**
 * The mobile Stitch screen starts with two residential types and two shared
 * amenities selected. It still uses the same SearchFilters model as desktop.
 */
export const INITIAL_MOBILE_SEARCH_FILTERS: SearchFilters = {
  ...INITIAL_SEARCH_FILTERS,
  propertyTypes: ['Apartment', 'Independent Villa'],
  amenities: ['parking', 'security'],
}

export type MobileChipSelection = {
  propertyTypes: SearchPropertyType[]
  bhk: SearchBhk
}

/** Source-selected chip indicators are seeded for mobile visual fidelity. */
export const INITIAL_MOBILE_CHIP_SELECTION: MobileChipSelection = {
  propertyTypes: ['Apartment'],
  bhk: '3',
}

export const MOBILE_PROPERTY_TYPE_OPTIONS: ReadonlyArray<{
  value: SearchPropertyType
  label: string
}> = [
  { value: 'Apartment', label: 'Apartment' },
  { value: 'Independent Villa', label: 'Villa' },
  { value: 'Penthouse', label: 'Penthouse' },
]

export const MOBILE_BHK_OPTIONS: ReadonlyArray<{ value: SearchBhk; label: string }> = [
  { value: '2', label: '2 BHK' },
  { value: '3', label: '3 BHK' },
  { value: '4', label: '4+ BHK' },
]

export const MOBILE_PRICE_OPTIONS: ReadonlyArray<{
  value: SearchPriceRange
  label: string
}> = [
  { value: 'all', label: '₹3 Cr – ₹6 Cr' },
  { value: 'under-3', label: 'Under ₹3 Cr' },
  { value: 'above-5', label: '₹6 Cr+' },
]

export const MOBILE_SORT_OPTIONS: ReadonlyArray<{
  value: SearchSort
  label: string
}> = [
  { value: 'relevance', label: 'Sort: Relevance' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
]

export const SEARCH_RESULT_PRICE_RANGES: ReadonlyArray<{
  value: SearchPriceRange
  label: string
}> = [
  { value: 'all', label: 'Any budget' },
  { value: 'under-3', label: 'Under ₹3.5 Cr' },
  { value: '3-to-5', label: '₹3.5 Cr – ₹5.5 Cr' },
  { value: 'above-5', label: '₹5.5 Cr+' },
]

export const SEARCH_RESULT_BHK_OPTIONS: ReadonlyArray<{ value: SearchBhk; label: string }> = [
  { value: 'all', label: 'Any' },
  { value: '2', label: '2 BHK' },
  { value: '3', label: '3 BHK' },
  { value: '4', label: '4+ BHK' },
]

export const SEARCH_RESULT_AREA_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '0', label: 'Any size' },
  { value: '1500', label: '1,500+ sq. ft.' },
  { value: '2500', label: '2,500+ sq. ft.' },
  { value: '3500', label: '3,500+ sq. ft.' },
]

export const SEARCH_RESULT_AMENITIES: ReadonlyArray<{
  value: SearchAmenity
  label: string
}> = [
  { value: 'parking', label: 'Covered Parking' },
  { value: 'security', label: '24/7 Gated Security' },
  { value: 'clubhouse', label: 'Clubhouse & Pool' },
  { value: 'vastu', label: 'Vastu Compliant' },
]

export const SEARCH_RESULT_SORT_OPTIONS: ReadonlyArray<{
  value: SearchSort
  label: string
}> = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'area-desc', label: 'Area: Largest First' },
]

export const SEARCH_RESULT_PROPERTIES: readonly SearchResultProperty[] = [
  {
    id: 'sea-breeze-residence',
    title: '3 BHK Sea-Breeze Residence',
    price: '₹4.65 Cr',
    priceValue: 465,
    intent: 'For Sale',
    location: 'Bandra West, Mumbai · Near Pali Hill',
    specs: '3 BHK · 1,680 sq. ft.',
    description:
      'Cross-ventilated corner home with teak joinery, sunlit balcony, and two covered parking bays.',
    mobileDescription:
      'Cross-ventilated corner home with teak joinery and two covered parking bays.',
    propertyType: 'Apartment',
    bhk: 3,
    area: 1680,
    amenities: ['parking', 'security', 'clubhouse'],
    image: PROPERTY_IMAGES.seaBreezeLivingRoom,
    imageAlt: '3 BHK apartment in Bandra West, Mumbai',
    featured: true,
    rera: true,
    saveable: true,
  },
  {
    id: 'courtyard-villa',
    title: '4 BHK Courtyard Villa',
    price: '₹5.90 Cr',
    priceValue: 590,
    intent: 'For Sale',
    location: 'Indiranagar, Bengaluru · Near 100 Feet Road',
    specs: '4 BHK · 3,240 sq. ft.',
    description:
      'Vastu-compliant tropical modern villa with private landscaped courtyard and solar backup.',
    propertyType: 'Independent Villa',
    bhk: 4,
    area: 3240,
    amenities: ['parking', 'security', 'vastu'],
    image: PROPERTY_IMAGES.indiranagarVilla,
    imageAlt: '4 BHK independent villa in Indiranagar, Bengaluru',
    mobileImageAlt: '4 BHK villa in Indiranagar, Bengaluru',
    mobileDescription:
      'Vastu-compliant tropical modern villa with private landscaped courtyard.',
    rera: true,
    saveable: true,
  },
  {
    id: 'sky-penthouse',
    title: 'Golf-Facing Sky Penthouse',
    price: '₹7.20 Cr',
    priceValue: 720,
    intent: 'For Sale',
    location: 'DLF Phase 5, Gurugram · Golf Course Road',
    specs: '4 BHK · 4,100 sq. ft.',
    description:
      'Double-height living room, private lift lobby, and panoramic views over fairways.',
    propertyType: 'Penthouse',
    bhk: 4,
    area: 4100,
    amenities: ['parking', 'security', 'clubhouse'],
    image: PROPERTY_IMAGES.golfPenthouse,
    imageAlt: '4 BHK penthouse in DLF Phase 5, Gurugram',
    featured: true,
    rera: true,
    saveable: true,
  },
  {
    id: 'stone-clad-duplex',
    title: '4 BHK Stone-Clad Duplex',
    price: '₹3.25 Cr',
    priceValue: 325,
    intent: 'For Sale',
    location: 'Jubilee Hills, Hyderabad · Near KBR Park',
    specs: '4 BHK · 2,950 sq. ft.',
    description:
      'Quiet cul-de-sac duplex with natural granite facade, rooftop deck, and home office.',
    propertyType: 'Independent Villa',
    bhk: 4,
    area: 2950,
    amenities: ['parking', 'security', 'vastu'],
    image: PROPERTY_IMAGES.jubileeHillsResidence,
    imageAlt: '4 BHK duplex in Jubilee Hills, Hyderabad',
    rera: true,
    saveable: true,
  },
  {
    id: 'tree-lined-residence',
    title: '3 BHK Tree-Lined Residence',
    price: '₹2.45 Cr',
    priceValue: 245,
    intent: 'For Sale',
    location: 'Koregaon Park, Pune · Near Lane 7',
    specs: '3 BHK · 1,720 sq. ft.',
    description:
      'Ready-to-move boutique apartment with oak flooring, study nook, and 24/7 security.',
    propertyType: 'Apartment',
    bhk: 3,
    area: 1720,
    amenities: ['parking', 'security', 'clubhouse'],
    image: PROPERTY_IMAGES.koregaonParkResidence,
    imageAlt: '3 BHK apartment in Koregaon Park, Pune',
    rera: true,
    saveable: true,
  },
  {
    id: 'verandah-home',
    title: '3 BHK Verandah Home',
    price: '₹4.10 Cr',
    priceValue: 410,
    intent: 'For Sale',
    location: 'Boat Club Road, Chennai · Near Adyar Club',
    specs: '3 BHK · 2,140 sq. ft.',
    description:
      'High-ceiling residence with terrazzo floors, shaded verandah, and clubhouse access.',
    propertyType: 'Apartment',
    bhk: 3,
    area: 2140,
    amenities: ['parking', 'security', 'clubhouse'],
    image: PROPERTY_IMAGES.boatClubResidence,
    imageAlt: '3 BHK verandah home in Boat Club Road, Chennai',
    rera: true,
    saveable: true,
  },
]
