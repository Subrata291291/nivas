export const SUBSCRIPTION_BANNER =
  'Illustrative sample subscription & billing data for demonstration.'

export const CURRENT_PLAN = {
  badge: 'Active Subscription',
  id: 'DEMO-SUB-2026-0001',
  title: 'Professional Broker Plan (Annual)',
  description:
    'Includes 35 active listings, 5 monthly featured credits, and 60 priority qualified leads per month.',
  price: '₹5,599',
  unit: '/ mo',
  billing: 'Billed ₹67,188/yr + GST · Illustrative',
  renewal: '14 Nov 2025',
  paymentMethod: 'Demo method · no card stored',
  gstin: 'DEMO-GSTIN-0000',
} as const

export type UsageTone = 'brand' | 'warning'

export const USAGE_METERS = [
  {
    label: 'Active Listings Used',
    value: '24 / 35',
    width: '68.5%',
    note: '11 listing slots remaining in your current cycle.',
    tone: 'brand',
  },
  {
    label: 'Featured Listing Credits',
    value: '3 / 5',
    width: '60%',
    note: '3 credits remaining · Resets 01 Dec 2025.',
    tone: 'brand',
  },
  {
    label: 'Qualified Leads Unlocked',
    value: '52 / 60',
    width: '86.6%',
    note: '86% used · Consider an add-on lead pack or Agency tier.',
    tone: 'warning',
  },
] as const satisfies ReadonlyArray<{
  label: string
  value: string
  width: string
  note: string
  tone: UsageTone
}>

export const UPGRADE_PLAN = {
  badge: 'Recommended Upgrade',
  title: 'Agency Brokerage Suite',
  description:
    'Unlock unlimited listings, 15 monthly featured slots, team lead routing for 10 agents, and CRM webhook sync.',
  price: '₹15,199',
  unit: '/ mo',
  qualifier: '(Annual · Illustrative)',
} as const

export const ADD_ON_PACKS = {
  badge: 'On-Demand Add-Ons',
  title: 'Qualified Lead & Boost Packs',
  lead: {
    title: '25 Extra Qualified Buyer Leads',
    note: 'Valid 60 days · Illustrative',
    price: '₹4,999',
  },
  featured: {
    title: '30-Day Homepage Featured Slot',
    note: 'Single property boost · Illustrative',
    price: '₹3,499',
  },
} as const
