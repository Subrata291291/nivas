import { PROPERTY_IMAGES } from './images'
import {
  SEARCH_RESULT_AMENITIES,
  SEARCH_RESULT_PROPERTIES,
} from './propertySearchResults'
import type { SearchAmenity, SearchResultProperty } from './propertySearchResults'

export type PropertyDetailImage = {
  src: string
  alt: string
  mainAlt?: string
}

export type PropertyDetailFact = {
  label: string
  value: string
  highlight?: boolean
}

export type PropertyDetailAmenity = {
  icon: string
  label: string
}

export type PropertyDetailNearby = {
  icon: string
  title: string
  description: string
  distance: string
}

export type PropertyDetail = {
  id: string
  category: string
  reraId?: string
  title: string
  location: string
  price: string
  priceRate: string
  featured: boolean
  reraVerified: boolean
  gallery: readonly PropertyDetailImage[]
  keySpecs: readonly PropertyDetailFact[]
  description: readonly string[]
  specifications: readonly PropertyDetailFact[]
  features: readonly string[]
  amenities: readonly PropertyDetailAmenity[]
  localityNote: string
  map: {
    label: string
    zone: string
    landmark: string
    road: string
  }
  nearby: readonly PropertyDetailNearby[]
  /** Mobile Stitch screen presentation copy; falls back to shared fields. */
  mobileLocation?: string
  mobileDescription?: string
  mobileAmenityLabels?: readonly string[]
  mobileGalleryAlts?: readonly string[]
  mobileMapLabel?: string
  mobileLocalityNote?: string
  seller: {
    role: string
    name: string
    kyc: boolean
  }
  similarPropertyIds: readonly string[]
}

type PropertyDetailOverrides = Partial<
  Omit<
    PropertyDetail,
    'id' | 'title' | 'price' | 'category' | 'featured' | 'reraVerified'
  >
>

const SOURCE_SIMILAR_PROPERTY_IDS = [
  'tree-lined-residence',
  'verandah-home',
  'courtyard-villa',
] as const

const SOURCE_SIMILAR_IMAGE_ALTS: Record<string, string> = {
  'tree-lined-residence': '3 BHK in Koregaon Park',
  'verandah-home': '3 BHK in Boat Club Road',
  'courtyard-villa': '4 BHK in Indiranagar',
}

const MOBILE_SIMILAR_IMAGE_ALTS: Record<string, string> = {
  'tree-lined-residence': '3 BHK Koregaon Park',
  'verandah-home': '3 BHK Boat Club Road',
  'courtyard-villa': '4 BHK Indiranagar',
}

const AMENITY_ICONS: Record<SearchAmenity, string> = {
  parking: 'local_parking',
  security: 'security',
  clubhouse: 'fitness_center',
  vastu: 'verified',
}

/**
 * Detail-only copy and imagery from the desktop Property Detail Stitch screen.
 * Shared listing fields come from SEARCH_RESULT_PROPERTIES; image URLs come only
 * from PROPERTY_IMAGES.
 */
const SEA_BREEZE_DETAIL: PropertyDetailOverrides = {
  reraId: 'P51800048219',
  location: 'Bandra West, Mumbai · Near Pali Hill & Carter Road',
  priceRate: '₹27,678 / sq. ft. · Negotiable',
  gallery: [
    {
      src: PROPERTY_IMAGES.seaBreezeLivingRoom,
      alt: 'Living & dining area',
      mainAlt: '3 BHK Sea-Breeze Residence living room',
    },
    { src: PROPERTY_IMAGES.modularKitchen, alt: 'Modular kitchen' },
    { src: PROPERTY_IMAGES.masterBedroom, alt: 'Master bedroom suite' },
    { src: PROPERTY_IMAGES.sunlitBalcony, alt: 'Sunlit verandah balcony' },
  ],
  keySpecs: [
    { label: 'Configuration', value: '3 BHK · 3 Baths' },
    { label: 'Carpet Area', value: '1,680 sq. ft.' },
    { label: 'Floor & Facing', value: '11th of 18 · West' },
    { label: 'Possession', value: 'Ready to Move', highlight: true },
  ],
  description: [
    'Situated on a quiet tree-lined lane near Pali Hill in Bandra West, this sunlit 3 BHK corner apartment offers uninterrupted sea-breeze cross-ventilation and warm architectural finishes. Thoughtfully renovated with Burma teak joinery, Italian limestone flooring in the living room, and a full-width verandah overlooking mature rain trees.',
    'The building is a low-density 18-storey society with two apartments per floor, dedicated EV charging, and two side-by-side covered stilt parking bays.',
  ],
  specifications: [
    { label: 'Super built-up area', value: '2,050 sq. ft.' },
    { label: 'Furnishing', value: 'Semi-Furnished' },
    { label: 'Parking', value: '2 Covered Bays' },
    { label: 'Property age', value: '4 Years' },
    { label: 'Vastu compliance', value: 'East Entrance' },
    { label: 'Monthly maintenance', value: '₹18,500 / mo' },
  ],
  features: [
    'Teakwood Joinery',
    'Modular Kitchen',
    'Double-Glazed Windows',
    'Private Utility & Staff Room',
  ],
  amenities: [
    { icon: 'security', label: '24/7 Gated Security' },
    { icon: 'local_parking', label: 'EV Charging Bays' },
    { icon: 'fitness_center', label: 'Fitness Studio' },
    { icon: 'deck', label: 'Landscaped Terrace' },
    { icon: 'bolt', label: '100% Power Backup' },
    { icon: 'water_drop', label: 'Rainwater Harvesting' },
  ],
  localityNote:
    'Bandra West, Mumbai · Exact street and flat number remain private until visit confirmation',
  map: {
    label: 'Bandra West',
    zone: 'Pali Hill / Bandra West Zone',
    landmark: 'Carter Road Promenade',
    road: 'Linking Road',
  },
  nearby: [
    {
      icon: 'subway',
      title: 'Bandra Metro & Rail',
      description: 'Transit hub',
      distance: '1.4 km',
    },
    {
      icon: 'local_hospital',
      title: 'Lilavati Hospital',
      description: 'Multi-specialty care',
      distance: '1.8 km',
    },
    {
      icon: 'school',
      title: 'St. Stanislaus High School',
      description: 'Education',
      distance: '0.9 km',
    },
    {
      icon: 'park',
      title: 'Joggers Park & Carter Rd',
      description: 'Waterfront & park',
      distance: '0.6 km',
    },
  ],
  mobileLocation: 'Bandra West, Mumbai · Near Pali Hill',
  mobileDescription:
    'Sunlit 3 BHK corner apartment near Pali Hill featuring Burma teak joinery, Italian limestone flooring, and cross-ventilation. Two covered stilt parking bays included.',
  mobileAmenityLabels: [
    '24/7 Gated Security',
    '2 Covered Parking',
    'EV Charging',
    'Modular Kitchen',
    'Fitness Studio',
  ],
  mobileGalleryAlts: ['Living room', 'Kitchen', 'Bedroom', 'Balcony'],
  mobileMapLabel: 'Bandra West',
  mobileLocalityNote: 'Exact building and unit number are shared privately after inquiry verification.',
  seller: {
    role: 'Listed by Verified Broker',
    name: 'Western Suburbs Realty',
    kyc: true,
  },
}

const DETAIL_OVERRIDES: Record<string, PropertyDetailOverrides> = {
  'sea-breeze-residence': SEA_BREEZE_DETAIL,
}

function formatPriceRate(property: SearchResultProperty): string {
  const perSquareFoot = Math.round((property.priceValue * 10_000_000) / property.area)
  return `₹${perSquareFoot.toLocaleString('en-IN')} / sq. ft. · Negotiable`
}

function getSimilarPropertyIds(propertyId: string): readonly string[] {
  const allIds = SEARCH_RESULT_PROPERTIES.map((property) => property.id)
  const remaining = allIds.filter((id) => id !== propertyId)
  const sourceSelection: readonly string[] = SOURCE_SIMILAR_PROPERTY_IDS.filter(
    (id) => id !== propertyId,
  )
  const combined = [
    ...sourceSelection,
    ...remaining.filter((id) => !sourceSelection.includes(id)),
  ]
  return combined.slice(0, 3)
}

function getGenericDetail(property: SearchResultProperty): PropertyDetailOverrides {
  const amenityLabels = property.amenities.flatMap((amenity) => {
    const option = SEARCH_RESULT_AMENITIES.find((item) => item.value === amenity)
    return option ? [option.label] : []
  })

  return {
    priceRate: formatPriceRate(property),
    gallery: [{ src: property.image, alt: property.imageAlt }],
    keySpecs: [
      { label: 'Configuration', value: `${property.bhk} BHK · ${property.bhk} Baths` },
      { label: 'Carpet Area', value: `${property.area.toLocaleString('en-IN')} sq. ft.` },
      { label: 'Floor & Facing', value: 'On request' },
      { label: 'Possession', value: 'Ready to Move', highlight: true },
    ],
    description: [property.description],
    specifications: [
      { label: 'Super built-up area', value: 'On request' },
      { label: 'Furnishing', value: 'Semi-Furnished' },
      {
        label: 'Parking',
        value: property.amenities.includes('parking') ? 'Covered Parking' : 'On request',
      },
      { label: 'Property age', value: 'On request' },
      {
        label: 'Vastu compliance',
        value: property.amenities.includes('vastu') ? 'Vastu Compliant' : 'On request',
      },
      { label: 'Monthly maintenance', value: 'On request' },
    ],
    features: amenityLabels,
    amenities: property.amenities.map((amenity) => ({
      icon: AMENITY_ICONS[amenity],
      label:
        SEARCH_RESULT_AMENITIES.find((item) => item.value === amenity)?.label ?? 'Verified feature',
    })),
    localityNote: `${property.location} · Exact street and flat number remain private until visit confirmation`,
    map: {
      label: property.location.split(' · ')[0],
      zone: 'Approximate locality zone',
      landmark: 'Nearby landmark',
      road: 'Main road',
    },
    nearby: [],
    mobileDescription: property.description,
    mobileAmenityLabels: amenityLabels,
    mobileMapLabel: property.location.split(' · ')[0],
    mobileLocalityNote: `${property.location} · Exact street and flat number remain private until visit confirmation`,
    seller: {
      role: 'Listed by Verified Broker',
      name: 'Verified listing partner',
      kyc: true,
    },
  }
}

export function getPropertyDetail(propertyId: string | undefined): PropertyDetail | null {
  if (!propertyId) return null

  const property = SEARCH_RESULT_PROPERTIES.find((item) => item.id === propertyId)
  if (!property) return null

  const override = DETAIL_OVERRIDES[propertyId] ?? getGenericDetail(property)

  return {
    id: property.id,
    category: `${property.intent} · ${property.propertyType}`,
    title: property.title,
    price: property.price,
    location: override.location ?? property.location,
    priceRate: override.priceRate ?? formatPriceRate(property),
    featured: Boolean(property.featured),
    reraVerified: Boolean(property.rera),
    reraId: override.reraId,
    gallery: override.gallery ?? [{ src: property.image, alt: property.imageAlt }],
    keySpecs: override.keySpecs ?? [],
    description: override.description ?? [property.description],
    specifications: override.specifications ?? [],
    features: override.features ?? [],
    amenities: override.amenities ?? [],
    localityNote: override.localityNote ?? property.location,
    map: override.map ?? {
      label: property.location.split(' · ')[0],
      zone: 'Approximate locality zone',
      landmark: 'Nearby landmark',
      road: 'Main road',
    },
    nearby: override.nearby ?? [],
    mobileLocation: override.mobileLocation,
    mobileDescription: override.mobileDescription,
    mobileAmenityLabels: override.mobileAmenityLabels,
    mobileGalleryAlts: override.mobileGalleryAlts,
    mobileMapLabel: override.mobileMapLabel,
    mobileLocalityNote: override.mobileLocalityNote,
    seller: override.seller ?? {
      role: 'Listed by Verified Broker',
      name: 'Verified listing partner',
      kyc: true,
    },
    similarPropertyIds: getSimilarPropertyIds(property.id),
  }
}

export function getSimilarPropertyImageAlt(propertyId: string, fallback: string): string {
  return SOURCE_SIMILAR_IMAGE_ALTS[propertyId] ?? fallback
}

export function getMobileSimilarPropertyImageAlt(propertyId: string, fallback: string): string {
  return MOBILE_SIMILAR_IMAGE_ALTS[propertyId] ?? fallback
}
