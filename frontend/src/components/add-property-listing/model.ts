export const STEP_LABELS = [
  'Basic Info',
  'Details',
  'Location',
  'Photos',
  'Description',
  'Review',
] as const

export type StepNumber = 1 | 2 | 3 | 4 | 5 | 6

export const PROPERTY_TYPES = [
  'Apartment',
  'Independent Villa',
  'Penthouse',
  'Commercial Office',
  'Residential Plot',
] as const

export const LISTING_MODES = ['For Sale', 'For Rent'] as const

export const BEDROOM_OPTIONS = ['1 BHK', '2 BHK', '3 BHK', '4 BHK', '5+ BHK'] as const

export const BATHROOM_OPTIONS = ['1', '2', '3', '4+'] as const

export const PROPERTY_AGE_OPTIONS = [
  'New / Under Construction',
  '1 – 5 Years',
  '5 – 10 Years',
  '10+ Years',
] as const

export const COUNTRY_OPTIONS = ['India', 'UAE (Coming soon)', 'Singapore (Coming soon)'] as const

export const AMENITIES = [
  'Covered Parking',
  '24/7 Security',
  'EV Charging',
  'Swimming Pool',
  'Fitness Studio',
  'Power Backup',
] as const

export const FEATURES = [
  'Teakwood Joinery',
  'Modular Kitchen',
  'Double-Glazed Windows',
  'Vastu Compliant',
] as const

export type PropertyType = (typeof PROPERTY_TYPES)[number]
export type ListingMode = (typeof LISTING_MODES)[number]
export type BedroomOption = (typeof BEDROOM_OPTIONS)[number]
export type BathroomOption = (typeof BATHROOM_OPTIONS)[number]
export type PropertyAgeOption = (typeof PROPERTY_AGE_OPTIONS)[number]
export type CountryOption = (typeof COUNTRY_OPTIONS)[number]

export type ListingPhotoUploadStatus = 'local' | 'uploading' | 'uploaded' | 'failed'

export type ListingPhoto = {
  id: string
  src: string
  alt: string
  name: string
  isLocalPreview: boolean
  /** Actual selected file for upload (in-memory only; never serialized). */
  file?: File
  uploadStatus?: ListingPhotoUploadStatus
  uploadError?: string | null
  serverImageId?: number | null
  serverFileUrl?: string | null
}

export type ListingDraft = {
  title: string
  propertyType: PropertyType | ''
  listingFor: ListingMode | ''
  askingPrice: string
  reraId: string
  bedrooms: BedroomOption | ''
  bathrooms: BathroomOption | ''
  carpetArea: string
  floor: string
  propertyAge: PropertyAgeOption | ''
  amenities: string[]
  country: CountryOption | ''
  state: string
  city: string
  locality: string
  landmark: string
  exactAddress: string
  photos: ListingPhoto[]
  description: string
  features: string[]
  confirmation: boolean
}

export type DraftField = keyof ListingDraft
export type FormErrors = Partial<Record<DraftField, string>>
export type UpdateField = <Field extends DraftField>(
  field: Field,
  value: ListingDraft[Field],
) => void

export const FIELD_IDS: Record<DraftField, string> = {
  title: 'add-property-title',
  propertyType: 'add-property-type',
  listingFor: 'add-property-listing-for',
  askingPrice: 'add-property-price',
  reraId: 'add-property-rera',
  bedrooms: 'add-property-bedrooms',
  bathrooms: 'add-property-bathrooms',
  carpetArea: 'add-property-carpet-area',
  floor: 'add-property-floor',
  propertyAge: 'add-property-age',
  amenities: 'add-property-amenities',
  country: 'add-property-country',
  state: 'add-property-state',
  city: 'add-property-city',
  locality: 'add-property-locality',
  landmark: 'add-property-landmark',
  exactAddress: 'add-property-exact-address',
  photos: 'add-property-photo-input',
  description: 'add-property-description',
  features: 'add-property-features',
  confirmation: 'add-property-confirmation',
}

export const STEP_FIELDS: ReadonlyArray<readonly DraftField[]> = [
  ['title', 'propertyType', 'listingFor', 'askingPrice', 'reraId'],
  ['bedrooms', 'bathrooms', 'carpetArea', 'floor', 'propertyAge'],
  ['country', 'state', 'city', 'locality', 'landmark', 'exactAddress'],
  ['photos'],
  ['description'],
  ['confirmation'],
]

const SOURCE_IMAGE_LIVING_ROOM =
  'https://lh3.googleusercontent.com/aida/ALJJyrCdopBHkTqnmBtv3Ii3OZHfXdYuLBHzzY5hKTgfIcp2MA4F98554ZNQciYNbhW6AdFv9zyF8ciaBBBNGbXpswuqhY5lZv_0YCy8IkNohTACVt8IsqOjyokrYwfY3uV6RhUHt0uluUwu0HrzF92uWluwHhcS-o29HBn9bq3UdWM2t5pyY6UceQ89FLJv3YbqscDvQAWJJH5YUVO9X3Zr9N6HptL35Qr-oj3z5V9Kp4yJ771krI2SwAvx5pfI'
const SOURCE_IMAGE_KITCHEN =
  'https://lh3.googleusercontent.com/aida/ALJJyrDJABIX_2Z86XVvriSR5A2Kfv5TSWhDG5AD6YyNhy0ZF8YOYtpmg0PhEtaTxyzeYGQ41-lQR0G9wBtLGntySGE95kBQKEnIyBpNm_-y-HP69FaUE7DEyDRevquu8P03OT9lKYoex8HsxtJTq7F7rIqj_XTSUVB61rLBkFJlxCL_5wcgHzu3iLw4H2A1vd-_0cb6sh6pt24OLscq7Zh6TrnviMr-Am8lTByOMDlceCrMQSMQgbZvuQ'
const SOURCE_IMAGE_BEDROOM =
  'https://lh3.googleusercontent.com/aida/ALJJyrAcL9sC85c4urkMOISa1yZvprFomkBUjvQskVAqXs6Zwh5b_BTIg69rOK8adWTMUMZ43u0PsMdS1Cz9F0bBAFk2K7DZlYvfYdLe2ZlnnTLHL7x8bXotwGcCqVXgkQBQrSJPxweNPfh3fR1X5Rtcj2yWY6w-bl-kNYs6zPv5A1qgDyA0lmFldqYHBnnIxtYClW11sua_-y5i6SfkZx0IUuAygK_TUC7SE28h8iT5ELzLHtk1hZMIaQ'

const INITIAL_PHOTOS: readonly ListingPhoto[] = [
  {
    id: 'source-living-room',
    src: SOURCE_IMAGE_LIVING_ROOM,
    alt: 'Living room',
    name: 'Living room sample photo',
    isLocalPreview: false,
  },
  {
    id: 'source-kitchen',
    src: SOURCE_IMAGE_KITCHEN,
    alt: 'Kitchen',
    name: 'Kitchen sample photo',
    isLocalPreview: false,
  },
  {
    id: 'source-bedroom',
    src: SOURCE_IMAGE_BEDROOM,
    alt: 'Bedroom',
    name: 'Bedroom sample photo',
    isLocalPreview: false,
  },
]

export const INITIAL_DRAFT: ListingDraft = {
  title: '3 BHK Sea-Breeze Residence',
  propertyType: 'Apartment',
  listingFor: 'For Sale',
  askingPrice: '4,65,00,000',
  reraId: 'P51800048219',
  bedrooms: '3 BHK',
  bathrooms: '3',
  carpetArea: '1680',
  floor: '11th of 18 floors',
  propertyAge: '1 – 5 Years',
  amenities: ['Covered Parking', '24/7 Security', 'EV Charging', 'Fitness Studio', 'Power Backup'],
  country: 'India',
  state: 'Maharashtra',
  city: 'Mumbai',
  locality: 'Bandra West',
  landmark: 'Near Pali Hill & Carter Road',
  exactAddress: 'Flat 1102, Sea Breeze CHS, 14th Road, Bandra West, Mumbai 400050',
  photos: INITIAL_PHOTOS.map((photo) => ({ ...photo })),
  description:
    'Situated on a quiet tree-lined lane near Pali Hill in Bandra West, this sunlit 3 BHK corner apartment offers uninterrupted sea-breeze cross-ventilation, Burma teak joinery, and two covered stilt parking bays.',
  features: ['Teakwood Joinery', 'Modular Kitchen'],
  confirmation: true,
}

export function parseInrAmount(value: string): number | null {
  const normalized = value.replace(/[\s,₹]/g, '')
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null
  const amount = Number(normalized)
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

export function formatCompactInr(amount: number): string {
  if (amount >= 1_00_00_000) {
    return `₹${trimDecimals(amount / 1_00_00_000)} Cr`
  }
  if (amount >= 1_00_000) {
    return `₹${trimDecimals(amount / 1_00_000)} Lakh`
  }
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(amount)}`
}

function trimDecimals(value: number): string {
  return value.toFixed(2).replace(/\.00$/, '')
}

export function formatCarpetArea(value: string): string {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) return value
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount)
}

export function formatFloorForPreview(value: string): string {
  const floor = value.split(' of ')[0]?.trim()
  return floor ? `${floor} Floor` : 'Floor on request'
}

export function validateStep(step: StepNumber, draft: ListingDraft): FormErrors {
  const errors: FormErrors = {}

  if (step === 1) {
    if (!draft.title.trim()) errors.title = 'Enter a property title.'
    if (!draft.propertyType) errors.propertyType = 'Select a property type.'
    if (!draft.listingFor) errors.listingFor = 'Choose whether the listing is for sale or rent.'
    if (parseInrAmount(draft.askingPrice) === null) {
      errors.askingPrice = 'Enter a valid INR amount.'
    }
    if (!draft.reraId.trim()) {
      errors.reraId = 'Enter the RERA registration ID for admin verification.'
    }
  }

  if (step === 2) {
    if (!draft.bedrooms) errors.bedrooms = 'Select the number of bedrooms.'
    if (!draft.bathrooms) errors.bathrooms = 'Select the number of bathrooms.'
    if (!draft.carpetArea.trim() || Number(draft.carpetArea) <= 0) {
      errors.carpetArea = 'Enter the carpet area in sq. ft.'
    }
    if (!draft.floor.trim()) errors.floor = 'Enter the floor details.'
    if (!draft.propertyAge) errors.propertyAge = 'Select the property age.'
  }

  if (step === 3) {
    if (!draft.country) errors.country = 'Select a country.'
    if (!draft.state.trim()) errors.state = 'Enter the state.'
    if (!draft.city.trim()) errors.city = 'Enter the city.'
    if (!draft.locality.trim()) errors.locality = 'Enter the public locality.'
    if (!draft.landmark.trim()) errors.landmark = 'Enter a nearby landmark.'
    if (!draft.exactAddress.trim()) errors.exactAddress = 'Enter the private exact address.'
  }

  if (step === 4 && draft.photos.length < 3) {
    errors.photos = 'Add at least 3 property photos.'
  }

  if (step === 5 && !draft.description.trim()) {
    errors.description = 'Enter a property description.'
  }

  if (step === 6 && !draft.confirmation) {
    errors.confirmation = 'Confirm the details before continuing.'
  }

  return errors
}

export function firstErrorField(errors: FormErrors): DraftField | null {
  for (const field of Object.keys(FIELD_IDS) as DraftField[]) {
    if (errors[field]) return field
  }
  return null
}

export function firstNameForStep(step: StepNumber, errors: FormErrors): DraftField | null {
  for (const field of STEP_FIELDS[step - 1] ?? []) {
    if (errors[field]) return field
  }
  return null
}

export function findFirstInvalidStep(draft: ListingDraft): StepNumber | null {
  for (let step = 1; step <= 6; step += 1) {
    const errors = validateStep(step as StepNumber, draft)
    if (Object.keys(errors).length > 0) return step as StepNumber
  }
  return null
}
