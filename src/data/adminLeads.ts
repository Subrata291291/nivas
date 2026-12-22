export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Qualified',
  'Visit Scheduled',
  'Visited',
  'Negotiation',
  'Converted',
  'Lost',
] as const

export type LeadStatus = (typeof LEAD_STATUSES)[number]

export const LEAD_SOURCES = [
  'Property Detail Form',
  'Homepage Inquiry',
  'Featured Listing',
  'Broker Referral',
] as const

export type LeadSource = (typeof LEAD_SOURCES)[number]

export const BROKER_OPTIONS = [
  'Demo Realty A',
  'Demo Realty B',
  'Demo Realty C',
  'Demo Realty D',
  'Demo Realty E',
  'Demo Realty F',
  'Unassigned',
] as const

export const LEAD_SORT_OPTIONS = [
  { value: 'followup', label: 'Sort: Follow-up Date' },
  { value: 'newest', label: 'Newest First' },
  { value: 'value', label: 'Property Value: High to Low' },
] as const

export type LeadSort = (typeof LEAD_SORT_OPTIONS)[number]['value']

export type Lead = {
  id: string
  buyer: string
  buyerPhone: string
  buyerEmail: string
  seller: string
  sellerPhone: string
  sellerEmail: string
  propertyName: string
  propertyMeta: string
  propertyValueCr: number
  privateAddress: string
  followupLabel: string
  followupDate: string
  status: LeadStatus
  source: LeadSource
  broker: string
  createdOrder: number
}

export const DEMO_LEADS: readonly Lead[] = [
  {
    id: 'LD-D841',
    buyer: 'Demo 01',
    buyerPhone: 'Synthetic contact · no real number',
    buyerEmail: 'buyer01@example.invalid',
    seller: 'Demo Realty A',
    sellerPhone: 'Synthetic contact · no real number',
    sellerEmail: 'desk-a@example.invalid',
    propertyName: '3 BHK Demo Home',
    propertyMeta: 'Demo District · ₹4.65 Cr',
    propertyValueCr: 4.65,
    privateAddress: 'Synthetic demo address — not a real location',
    followupLabel: '29 Nov',
    followupDate: '2026-11-29',
    status: 'Visit Scheduled',
    source: 'Property Detail Form',
    broker: 'Demo Realty A',
    createdOrder: 1,
  },
  {
    id: 'LD-D840',
    buyer: 'Demo 02',
    buyerPhone: 'Synthetic contact · no real number',
    buyerEmail: 'buyer02@example.invalid',
    seller: 'Demo Owner 02',
    sellerPhone: 'Synthetic contact · no real number',
    sellerEmail: 'owner02@example.invalid',
    propertyName: '4 BHK Demo Villa',
    propertyMeta: 'Demo Quarter · ₹5.90 Cr',
    propertyValueCr: 5.9,
    privateAddress: 'Synthetic demo address — not a real location',
    followupLabel: '30 Nov',
    followupDate: '2026-11-30',
    status: 'Qualified',
    source: 'Featured Listing',
    broker: 'Demo Realty B',
    createdOrder: 2,
  },
  {
    id: 'LD-D839',
    buyer: 'Demo 03',
    buyerPhone: 'Synthetic contact · no real number',
    buyerEmail: 'buyer03@example.invalid',
    seller: 'Demo Realty C',
    sellerPhone: 'Synthetic contact · no real number',
    sellerEmail: 'desk-c@example.invalid',
    propertyName: 'Demo Sky Penthouse',
    propertyMeta: 'Demo Sector · ₹7.20 Cr',
    propertyValueCr: 7.2,
    privateAddress: 'Synthetic demo address — not a real location',
    followupLabel: '29 Nov',
    followupDate: '2026-11-29',
    status: 'Negotiation',
    source: 'Homepage Inquiry',
    broker: 'Demo Realty C',
    createdOrder: 3,
  },
  {
    id: 'LD-D838',
    buyer: 'Demo 04',
    buyerPhone: 'Synthetic contact · no real number',
    buyerEmail: 'buyer04@example.invalid',
    seller: 'Demo Realty D',
    sellerPhone: 'Synthetic contact · no real number',
    sellerEmail: 'desk-d@example.invalid',
    propertyName: '4 BHK Demo Duplex',
    propertyMeta: 'Demo Colony · ₹3.25 Cr',
    propertyValueCr: 3.25,
    privateAddress: 'Synthetic demo address — not a real location',
    followupLabel: '28 Nov',
    followupDate: '2026-11-28',
    status: 'New',
    source: 'Property Detail Form',
    broker: 'Unassigned',
    createdOrder: 4,
  },
  {
    id: 'LD-D837',
    buyer: 'Demo 05',
    buyerPhone: 'Synthetic contact · no real number',
    buyerEmail: 'buyer05@example.invalid',
    seller: 'Demo Realty E',
    sellerPhone: 'Synthetic contact · no real number',
    sellerEmail: 'desk-e@example.invalid',
    propertyName: '3 BHK Demo Home',
    propertyMeta: 'Demo Park · ₹2.45 Cr',
    propertyValueCr: 2.45,
    privateAddress: 'Synthetic demo address — not a real location',
    followupLabel: '01 Dec',
    followupDate: '2026-12-01',
    status: 'Contacted',
    source: 'Property Detail Form',
    broker: 'Demo Realty E',
    createdOrder: 5,
  },
  {
    id: 'LD-D836',
    buyer: 'Demo 06',
    buyerPhone: 'Synthetic contact · no real number',
    buyerEmail: 'buyer06@example.invalid',
    seller: 'Demo Realty F',
    sellerPhone: 'Synthetic contact · no real number',
    sellerEmail: 'desk-f@example.invalid',
    propertyName: '3 BHK Demo Verandah',
    propertyMeta: 'Demo Road · ₹4.10 Cr',
    propertyValueCr: 4.1,
    privateAddress: 'Synthetic demo address — not a real location',
    followupLabel: '02 Dec',
    followupDate: '2026-12-02',
    status: 'Visited',
    source: 'Broker Referral',
    broker: 'Demo Realty F',
    createdOrder: 6,
  },
  {
    id: 'LD-D835',
    buyer: 'Demo 07',
    buyerPhone: 'Synthetic contact · no real number',
    buyerEmail: 'buyer07@example.invalid',
    seller: 'Demo Realty A',
    sellerPhone: 'Synthetic contact · no real number',
    sellerEmail: 'desk-a@example.invalid',
    propertyName: '4 BHK Demo Duplex',
    propertyMeta: 'Demo Hill · ₹8.20 Cr',
    propertyValueCr: 8.2,
    privateAddress: 'Synthetic demo address — not a real location',
    followupLabel: 'Closed',
    followupDate: '2026-11-25',
    status: 'Converted',
    source: 'Featured Listing',
    broker: 'Demo Realty A',
    createdOrder: 7,
  },
  {
    id: 'LD-D834',
    buyer: 'Demo 08',
    buyerPhone: 'Synthetic contact · no real number',
    buyerEmail: 'buyer08@example.invalid',
    seller: 'Demo Realty C',
    sellerPhone: 'Synthetic contact · no real number',
    sellerEmail: 'desk-c@example.invalid',
    propertyName: 'Demo Sky Penthouse',
    propertyMeta: 'Demo Sector · ₹7.20 Cr',
    propertyValueCr: 7.2,
    privateAddress: 'Synthetic demo address — not a real location',
    followupLabel: '—',
    followupDate: '2026-11-20',
    status: 'Lost',
    source: 'Homepage Inquiry',
    broker: 'Demo Realty C',
    createdOrder: 8,
  },
]

export const KPI_ITEMS = [
  { label: 'Total leads', value: '460', tone: 'default' },
  { label: 'New', value: '64', tone: 'brand' },
  { label: 'Qualified', value: '148', tone: 'default' },
  { label: 'Visit scheduled', value: '42', tone: 'default' },
  { label: 'Negotiation', value: '19', tone: 'warning' },
  { label: 'Converted', value: '28', tone: 'success' },
] as const

export const INITIAL_ACTIVITIES = [
  {
    title: 'Visit scheduled for Sat, 29 Nov at 11:00 AM',
    meta: 'By Demo Admin · 26 Nov 2026',
  },
  {
    title: 'Buyer budget verified (synthetic pre-approved range)',
    meta: 'By Demo Admin · 25 Nov 2026',
  },
] as const
