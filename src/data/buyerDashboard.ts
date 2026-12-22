const demoPropertyImage = (label: string, from: string, to: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" role="img" aria-label="${label}"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="640" height="400" fill="url(#sky)"/><path d="M0 300 L180 170 L300 270 L420 140 L640 320 L640 400 L0 400 Z" fill="#ffffff" opacity="0.28"/><path d="M110 300 L250 300 L250 190 L360 190 L360 300 L520 300 L520 400 L110 400 Z" fill="#ffffff" opacity="0.45"/><rect x="456" y="56" width="128" height="36" rx="18" fill="#ffffff" opacity="0.72"/><text x="520" y="80" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="600" fill="#004337">${label}</text></svg>`,
  )}`

export const BUYER_MODULES = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'saved', label: 'Saved properties', icon: 'favorite', count: '4' },
  { id: 'inquiries', label: 'My inquiries', icon: 'chat', count: '3' },
  { id: 'contacts', label: 'Contact requests', icon: 'contact_phone' },
  { id: 'visits', label: 'Visit requests', icon: 'event', count: '2' },
  { id: 'notifications', label: 'Notifications', icon: 'notifications', count: '2', tone: 'brand' },
  { id: 'profile', label: 'Profile settings', icon: 'person' },
] as const

export type BuyerModuleId = (typeof BUYER_MODULES)[number]['id']
export type BuyerBadgeTone = 'success' | 'info' | 'warning' | 'neutral'

export const BUYER_KPIS = [
  {
    label: 'Saved properties',
    value: '4',
    note: '2 in Demo A, 2 in Demo B',
    tone: 'brand',
  },
  {
    label: 'Active inquiries',
    value: '3',
    note: '1 awaiting broker reply',
    tone: 'neutral',
  },
  {
    label: 'Upcoming visits',
    value: '2',
    note: 'Next: Sat, 11:00 AM',
    tone: 'success',
  },
  {
    label: 'Approved contacts',
    value: '2',
    note: 'Privacy-verified introductions',
    tone: 'neutral',
  },
] as const satisfies ReadonlyArray<{
  label: string
  value: string
  note: string
  tone: 'brand' | 'success' | 'neutral'
}>

export const RECENT_INQUIRIES = [
  {
    property: 'Demo 3 BHK Residence',
    location: 'Demo District A · Demo City A',
    submitted: '26 Nov 2026',
    status: 'Visit Scheduled',
    tone: 'success',
  },
  {
    property: 'Demo 3 BHK Villa',
    location: 'Demo District B · Demo City B',
    submitted: '24 Nov 2026',
    status: 'Contact Approved',
    tone: 'info',
  },
  {
    property: 'Demo 4 BHK Courtyard Home',
    location: 'Demo District C · Demo City C',
    submitted: '22 Nov 2026',
    status: 'Under Review',
    tone: 'warning',
  },
] as const

export const UPCOMING_VISITS = [
  {
    time: 'Sat, 29 Nov · 11:00 AM',
    status: 'Confirmed',
    tone: 'success',
    property: 'Demo 3 BHK Residence',
    detail: 'Demo District A · Demo City A · Demo Realty West',
  },
  {
    time: 'Sun, 30 Nov · 4:30 PM',
    status: 'Pending Slot',
    tone: 'warning',
    property: 'Demo 3 BHK Villa',
    detail: 'Demo District B · Demo City B · Verified Demo Owner',
  },
] as const

export const SAVED_PROPERTIES = [
  {
    id: 'buyer-demo-saved-1',
    image: demoPropertyImage('Demo A', '#0f5c4d', '#4b635c'),
    alt: 'Synthetic demo residence interior',
    price: '₹4.65 Cr',
    saved: 'Saved 3 days ago',
    title: 'Demo 3 BHK Residence',
    detail: 'Demo District A · Demo City A · 1,680 sq. ft.',
  },
  {
    id: 'buyer-demo-saved-2',
    image: demoPropertyImage('Demo B', '#1c4f45', '#6b7f78'),
    alt: 'Synthetic demo villa interior',
    price: '₹2.45 Cr',
    saved: 'Saved 5 days ago',
    title: 'Demo 3 BHK Villa',
    detail: 'Demo District B · Demo City B · 1,720 sq. ft.',
  },
] as const

export const BUYER_INQUIRIES = [
  {
    title: 'Demo 3 BHK Residence · Demo District A, Demo City A',
    text: 'Inquiry: "Interested in a Saturday morning walkthrough and society details."',
    status: 'Visit Scheduled',
    tone: 'success',
  },
  {
    title: 'Demo 3 BHK Villa · Demo District B, Demo City B',
    text: 'Inquiry: "Is covered parking included in the quoted price?"',
    status: 'Contact Approved',
    tone: 'info',
  },
] as const

export const CONTACT_REQUESTS = [
  {
    name: 'Demo Realty West (KYC Broker)',
    detail: 'For: Demo 3 BHK Residence, Demo District A · Approved 26 Nov 2026',
    status: 'Coordinator Assigned',
    tone: 'success',
  },
  {
    name: 'Verified Demo Owner',
    detail: 'For: Demo 3 BHK Villa, Demo District B · Approved 24 Nov 2026',
    status: 'Message Thread Open',
    tone: 'success',
  },
] as const

export const VISIT_REQUESTS = [
  {
    time: 'Sat, 29 Nov 2026 · 11:00 AM',
    status: 'Confirmed',
    tone: 'success',
    title: 'Demo 3 BHK Residence',
    detail: 'Demo District A · Demo City A · Meet at Demo Gate',
  },
] as const

export const BUYER_NOTIFICATIONS = [
  {
    title: 'Visit confirmed for Saturday, 11:00 AM',
    text: 'Demo Realty West confirmed your walkthrough for Demo 3 BHK Residence.',
    time: '2 hours ago',
  },
  {
    title: 'New demo compliance note added',
    text: 'Demo 4 BHK Courtyard Home in Demo District C received a synthetic update.',
    time: 'Yesterday',
  },
] as const

export const BUYER_PROFILE = {
  name: 'Demo Buyer 01',
  email: 'buyer01@example.invalid',
  cities: 'Demo City A, Demo City B',
  budget: '₹2 Cr – ₹5 Cr',
} as const
