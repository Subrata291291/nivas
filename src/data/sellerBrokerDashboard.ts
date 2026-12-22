export const SELLER_MODULES = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'properties', label: 'My properties', icon: 'home_work', count: '11' },
  { id: 'add-property', label: 'Add property', icon: 'add_home' },
  { id: 'leads', label: 'Buyer leads', icon: 'group', count: '19', tone: 'brand' },
  { id: 'plans', label: 'Plans & featured', icon: 'workspace_premium' },
  { id: 'payments', label: 'Payment history', icon: 'receipt_long' },
  { id: 'verification', label: 'Profile & KYC', icon: 'verified_user' },
] as const

export type SellerModuleId = (typeof SELLER_MODULES)[number]['id']
export type SellerBadgeTone = 'success' | 'info' | 'warning' | 'error' | 'neutral'

export const SELLER_KPIS = [
  {
    label: 'Active listings',
    value: '8',
    note: '3 promoted as Featured',
    badge: 'Live',
    tone: 'success',
  },
  {
    label: 'Pending & rejected',
    value: '2 Pending · 1 Rejected',
    note: '1 listing needs verification doc re-upload',
    badge: 'Action needed',
    tone: 'warning',
  },
  {
    label: 'Subscription status',
    value: 'Pro Agency Plan',
    note: 'Renews 28 Dec 2026 · ₹9,999/mo',
    badge: 'Active',
    tone: 'info',
    compactValue: true,
  },
  {
    label: 'Total inquiries (30d)',
    value: '46',
    note: '+18% vs previous month',
    noteTone: 'success',
  },
  {
    label: 'Qualified buyer leads',
    value: '19',
    note: '6 visit requests scheduled',
    noteTone: 'brand',
  },
  {
    label: 'Listing views (30d)',
    value: '3,840',
    note: '1.2% inquiry conversion',
  },
] as const satisfies ReadonlyArray<{
  label: string
  value: string
  note: string
  badge?: string
  tone?: SellerBadgeTone
  noteTone?: 'success' | 'brand'
  compactValue?: boolean
}>

export const TOP_LISTINGS = [
  {
    title: 'Demo 3 BHK Residence',
    detail: 'Demo District A · Featured',
    views: '1,420',
    leads: '14',
    status: 'Approved',
    tone: 'success',
  },
  {
    title: 'Demo 4 BHK Duplex',
    detail: 'Demo District A · Standard',
    views: '312',
    leads: '0',
    status: 'Pending',
    tone: 'warning',
  },
  {
    title: 'Demo Office Floor',
    detail: 'Verification doc mismatch',
    views: '—',
    leads: '—',
    status: 'Rejected',
    tone: 'error',
  },
] as const

export const LATEST_LEADS = [
  {
    name: 'Demo Buyer 01',
    status: 'Qualified',
    tone: 'success',
    detail: 'Demo 3 BHK Residence · Visit Sat 11 AM',
  },
  {
    name: 'Demo Buyer 02',
    status: 'Contact Request',
    tone: 'info',
    detail: 'Demo 3 BHK Residence · Budget ₹4.5 Cr',
  },
] as const

export const SELLER_PROPERTIES = [
  {
    title: 'Demo 3 BHK Residence',
    detail: 'Demo District A, Demo City A · 1,680 sq. ft.',
    price: '₹4.65 Cr',
    status: 'Approved',
    tone: 'success',
    visibility: 'Featured',
    action: 'Edit',
  },
  {
    title: 'Demo 4 BHK Duplex',
    detail: 'Demo District A, Demo City A · 2,890 sq. ft.',
    price: '₹8.20 Cr',
    status: 'Pending review',
    tone: 'warning',
    visibility: 'Standard',
    action: 'Edit',
  },
  {
    title: 'Demo Office Floor',
    detail: 'Reason: demo verification mismatch',
    price: '₹11.50 Cr',
    status: 'Rejected',
    tone: 'error',
    visibility: 'Hidden',
    action: 'Fix & resubmit',
  },
] as const

export const SELLER_LEADS = [
  {
    buyer: 'Demo Buyer 01',
    budget: 'Budget: ₹4.5–5 Cr',
    property: 'Demo 3 BHK Residence',
    request: 'Visit Request (Sat 11 AM)',
    status: 'Qualified',
    tone: 'success',
    action: 'Confirm visit',
  },
  {
    buyer: 'Demo Buyer 02',
    budget: 'Preview budget approved',
    property: 'Demo 3 BHK Residence',
    request: 'Contact Request',
    status: 'New Lead',
    tone: 'info',
    action: 'Unlock contact',
  },
] as const

export const SELLER_PLANS = [
  {
    title: 'Featured Boost (30 Days)',
    price: '₹4,999',
    unit: '/ listing',
    description: 'Priority placement in demo search results and the demo featured carousel.',
    action: 'Purchase boost',
    variant: 'primary',
    current: false,
  },
  {
    title: 'Pro Agency Plan',
    price: '₹9,999',
    unit: '/ month',
    description: 'Up to 25 demo listings, 20 qualified demo leads, and 2 featured boosts.',
    action: 'Active until 28 Dec',
    variant: 'disabled',
    current: true,
  },
  {
    title: 'Enterprise Brokerage',
    price: '₹24,999',
    unit: '/ month',
    description: 'Unlimited demo listings, multi-city demo team seats, and CRM webhook preview.',
    action: 'Upgrade plan',
    variant: 'secondary',
    current: false,
  },
] as const

export const SELLER_PAYMENTS = [
  {
    id: 'DEMO-INV-2026-1104',
    description: 'Demo Pro Agency Monthly Subscription',
    date: '28 Nov 2026',
    amount: '₹9,999',
    status: 'Paid',
    tone: 'success',
  },
  {
    id: 'DEMO-INV-2026-1089',
    description: 'Demo Featured Listing Boost',
    date: '15 Nov 2026',
    amount: '₹4,999',
    status: 'Paid',
    tone: 'success',
  },
] as const

export const SELLER_PROFILE = {
  agency: 'Demo Realty West',
  city: 'Demo City A',
  verification: 'Valid through 31 Mar 2028 · Demo registration: DEMO-REG-A518',
} as const
