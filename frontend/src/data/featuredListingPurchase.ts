export const FEATURED_BANNER =
  'Illustrative sample boost pricing for demonstration — no live payment is processed.'

export const FEATURED_OVERLINE = 'Visibility & Lead Acceleration'
export const FEATURED_TITLE = 'Featured Listing Purchase'
export const FEATURED_SUBTITLE =
  'Promote an active listing to the top of city search results and the Nivas Homepage showcase.'
export const FEATURED_ELIGIBLE_COUNT = '3 eligible listings'

export type FeaturedListing = {
  id: string
  title: string
  location: string
  area: string
  price: string
  summary: string
  status: string
  image: string
  imageAlt: string
}

/**
 * Synthetic demo listings. Names and localities are invented; listing values,
 * areas, status, and boost pricing mirror the illustrative Stitch screen.
 */
export const FEATURED_LISTINGS = [
  {
    id: 'demo-sea-view',
    title: 'Sea View 4 BHK Residence',
    location: 'Demo Harbour, Mumbai',
    area: '3,450 sq.ft',
    price: '₹14.50 Cr',
    summary: 'Sea View 4 BHK Residence · Demo Harbour, Mumbai',
    status: 'Active',
    image: '/demo/featured-sea-view.svg',
    imageAlt: 'Demo harbour residence thumbnail',
  },
  {
    id: 'demo-courtview-villa',
    title: 'Courtview 4 BHK Villa',
    location: 'Demo Gardens, Bengaluru',
    area: '4,100 sq.ft',
    price: '₹8.75 Cr',
    summary: 'Courtview 4 BHK Villa · Demo Gardens, Bengaluru',
    status: 'Active',
    image: '/demo/featured-courtview-villa.svg',
    imageAlt: 'Demo gardens villa thumbnail',
  },
  {
    id: 'demo-horizon-penthouse',
    title: 'Horizon Penthouse',
    location: 'Demo Phase 5, Gurugram',
    area: '5,200 sq.ft',
    price: '₹11.20 Cr',
    summary: 'Horizon Penthouse · Demo Phase 5, Gurugram',
    status: 'Active',
    image: '/demo/featured-horizon-penthouse.svg',
    imageAlt: 'Demo penthouse thumbnail',
  },
] as const satisfies ReadonlyArray<FeaturedListing>

export type FeaturedBoost = {
  id: string
  name: string
  description: string
  price: number
  priceLabel: string
}

export const FEATURED_BOOSTS = [
  {
    id: '7-day-search-boost',
    name: '7-Day Search Boost',
    description: 'Top 3 placement in locality search results.',
    price: 1499,
    priceLabel: '₹1,499',
  },
  {
    id: '15-day-city-spotlight',
    name: '15-Day City Spotlight',
    description: 'Top of search + Featured badge + city email digest.',
    price: 2499,
    priceLabel: '₹2,499',
  },
  {
    id: '30-day-homepage-hero',
    name: '30-Day Homepage Hero',
    description: 'Homepage carousel + priority search + 3x lead alerts.',
    price: 3999,
    priceLabel: '₹3,999',
  },
] as const satisfies ReadonlyArray<FeaturedBoost>

export const FEATURED_DEFAULT_LISTING_ID = FEATURED_LISTINGS[0].id
export const FEATURED_DEFAULT_BOOST_ID = FEATURED_BOOSTS[1].id

export const FEATURED_GST_RATE = 0.18
export const FEATURED_CREDIT_NOTE =
  'You can also redeem 1 of your 3 remaining Professional Plan credits.'
export const FEATURED_TOAST = 'Featured boost activated (illustrative preview).'
export const FEATURED_PURCHASE_TITLE =
  'Demo only — no payment, order, or listing promotion is connected'

export function formatFeaturedINR(value: number): string {
  return `₹${value.toLocaleString('en-IN')}`
}

export function featuredGst(basePrice: number): number {
  return Math.round(basePrice * FEATURED_GST_RATE)
}
