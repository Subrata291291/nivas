import { PROPERTY_IMAGES } from './images'

export type SearchMode = 'buy' | 'rent' | 'commercial'

export type NavigationLink = {
  label: string
  href?: string
  to?: string
  active?: boolean
}

export type PropertyCardData = {
  id: string
  title: string
  price: string
  priceSuffix?: string
  intent: 'For Sale' | 'For Rent'
  intentTone?: 'highlight'
  location: string
  specs: string
  image: string
  imageAlt: string
  featured?: boolean
  rera?: boolean
  badge?: string
  saveable?: boolean
}

export const SEARCH_MODES: ReadonlyArray<{ id: SearchMode; label: string }> = [
  { id: 'buy', label: 'Buy' },
  { id: 'rent', label: 'Rent' },
  { id: 'commercial', label: 'Commercial' },
]

export const BUDGET_OPTIONS: Record<SearchMode, readonly string[]> = {
  buy: ['Any budget', '₹75 L – ₹1.5 Cr', '₹1.5 Cr – ₹3 Cr', '₹3 Cr – ₹6 Cr', '₹6 Cr+'],
  rent: ['Any monthly rent', '₹35,000 – ₹75,000/mo', '₹75,000 – ₹1.5 L/mo', '₹1.5 L+/mo'],
  commercial: ['Any budget', '₹75 L – ₹1.5 Cr', '₹1.5 Cr – ₹3 Cr', '₹3 Cr – ₹6 Cr', '₹6 Cr+'],
}

export const PROPERTY_TYPES = [
  'All types',
  'Apartment',
  'Independent Villa',
  'Penthouse',
  'Residential Plot',
  'Office Space',
] as const

export const PRIMARY_NAV: readonly NavigationLink[] = [
  { label: 'Buy', href: '#featured', active: true },
  { label: 'Rent', href: '#recent' },
  { label: 'Commercial', href: '#categories' },
  { label: 'Cities', href: '#locations' },
  { label: 'For Brokers', href: '#sellers-brokers' },
]

export const FEATURED_PROPERTIES: readonly PropertyCardData[] = [
  {
    id: 'sea-breeze-residence',
    title: '3 BHK Sea-Breeze Residence',
    price: '₹4.65 Cr',
    intent: 'For Sale',
    location: 'Bandra West, Mumbai · Near Pali Hill',
    specs: '3 Beds · 1,680 sq. ft.',
    image: PROPERTY_IMAGES.seaBreezeLivingRoom,
    imageAlt: '3 BHK apartment living room in Bandra West, Mumbai',
    featured: true,
    rera: true,
    saveable: true,
  },
  {
    id: 'courtyard-villa',
    title: '4 BHK Courtyard Villa',
    price: '₹5.90 Cr',
    intent: 'For Sale',
    location: 'Indiranagar, Bengaluru · Near 100 Feet Road',
    specs: '4 Beds · 3,240 sq. ft.',
    image: PROPERTY_IMAGES.contemporaryIndiranagarVilla,
    imageAlt: 'Contemporary independent villa in Indiranagar, Bengaluru',
    featured: true,
    rera: true,
    saveable: true,
  },
  {
    id: 'sky-penthouse',
    title: 'Golf-Facing Sky Penthouse',
    price: '₹7.20 Cr',
    intent: 'For Sale',
    location: 'DLF Phase 5, Gurugram · Golf Course Road',
    specs: '4 Beds · 4,100 sq. ft.',
    image: PROPERTY_IMAGES.golfPenthouse,
    imageAlt: 'Golf-facing penthouse in DLF Phase 5, Gurugram',
    featured: true,
    rera: true,
    saveable: true,
  },
]

export const RECENT_PROPERTIES: readonly PropertyCardData[] = [
  {
    id: 'stone-clad-duplex',
    title: '4 BHK Stone-Clad Duplex',
    price: '₹3.25 Cr',
    intent: 'For Sale',
    location: 'Jubilee Hills, Hyderabad · Near KBR Park',
    specs: '4 Beds · 2,950 sq. ft.',
    image: PROPERTY_IMAGES.jubileeHillsResidence,
    imageAlt: 'Modern stone-clad residence in Jubilee Hills, Hyderabad',
    badge: 'Added today',
  },
  {
    id: 'tree-lined-residence',
    title: '3 BHK Tree-Lined Residence',
    price: '₹92,000',
    priceSuffix: '/mo',
    intent: 'For Rent',
    intentTone: 'highlight',
    location: 'Koregaon Park, Pune · Near Lane 7',
    specs: '3 Beds · 1,720 sq. ft.',
    image: PROPERTY_IMAGES.koregaonParkResidence,
    imageAlt: 'Sunlit 3 BHK apartment in Koregaon Park, Pune',
    badge: '2 days ago',
  },
  {
    id: 'verandah-home',
    title: '3 BHK Verandah Home',
    price: '₹4.10 Cr',
    intent: 'For Sale',
    location: 'Boat Club Road, Chennai · Near Adyar Club',
    specs: '3 Beds · 2,140 sq. ft.',
    image: PROPERTY_IMAGES.boatClubResidence,
    imageAlt: 'Airy coastal-modern home in Boat Club Road, Chennai',
    badge: '3 days ago',
  },
]

export const LOCATIONS = [
  {
    name: 'Mumbai',
    areas: 'Bandra, Worli, Powai, Juhu',
    listings: '4,180 listings · From ₹1.4 Cr',
  },
  {
    name: 'Bengaluru',
    areas: 'Indiranagar, Koramangala, Whitefield',
    listings: '3,640 listings · From ₹95 L',
  },
  {
    name: 'Delhi NCR',
    areas: 'Gurugram, Vasant Vihar, Noida',
    listings: '3,120 listings · From ₹1.1 Cr',
  },
  {
    name: 'Pune & Hyderabad',
    areas: 'Koregaon Park, Jubilee Hills, Baner',
    listings: '3,860 listings · From ₹78 L',
  },
] as const

export const CATEGORIES = [
  {
    icon: 'domain',
    title: 'Apartments & Penthouses',
    description: 'Gated residences, duplexes, and sky villas in prime urban corridors.',
  },
  {
    icon: 'villa',
    title: 'Independent Villas',
    description: 'Private courtyard homes and gated villa communities with clear titles.',
  },
  {
    icon: 'business_center',
    title: 'Commercial Offices',
    description: 'Grade-A office floors, retail spaces, and pre-leased yield assets.',
  },
  {
    icon: 'landscape',
    title: 'Plotted Developments',
    description: 'RERA-approved residential plots with completed infrastructure.',
  },
] as const

export const HOW_IT_WORKS = [
  {
    icon: 'fact_check',
    title: 'Browse verified inventory',
    description:
      'Every listing is checked for RERA registration, carpet area accuracy, and locality landmarks before going live.',
  },
  {
    icon: 'lock',
    title: 'Request a private contact',
    description:
      'Seller phone numbers, personal emails, and exact unit numbers stay hidden publicly. Submit a free inquiry to connect.',
  },
  {
    icon: 'handshake',
    title: 'Schedule visits & close',
    description:
      'Track property visit requests, broker responses, and documentation milestones directly inside your Nivas dashboard.',
  },
] as const

export const TRUST_ITEMS = [
  {
    icon: 'verified',
    title: 'RERA & Title Audit',
    description: 'Mandatory document review prior to approval',
  },
  {
    icon: 'shield_person',
    title: 'No Public Spam',
    description: 'Owner contacts are never exposed publicly',
  },
  {
    icon: 'badge',
    title: 'KYC Brokers',
    description: 'Licensed agencies with verified track records',
  },
] as const

export const FOOTER_COLUMNS: ReadonlyArray<{
  title: string
  span: 2 | 3
  links: readonly NavigationLink[]
}> = [
  {
    title: 'Marketplace',
    span: 2,
    links: [
      { label: 'Buy Residential', href: '#featured' },
      { label: 'Rent Homes', href: '#recent' },
      { label: 'Commercial Spaces', href: '#categories' },
      { label: 'Popular Cities', href: '#locations' },
    ],
  },
  {
    title: 'Sellers & Brokers',
    span: 3,
    links: [
      { label: 'List a Property', to: '/seller/properties/new' },
      { label: 'Featured Listing Plans', to: '/seller/billing/plans' },
      { label: 'Broker Subscriptions', to: '/seller/billing/subscription' },
      { label: 'Verification Guidelines', href: '#how-it-works' },
    ],
  },
  {
    title: 'Company & Legal',
    span: 3,
    links: [
      { label: 'About Us', href: '#how-it-works' },
      { label: 'Contact Us', href: '#sellers-brokers' },
      { label: 'Terms & Conditions', href: '#' },
      { label: 'Privacy Policy', href: '#' },
    ],
  },
]
