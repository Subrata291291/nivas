export type RevenueKpiTone = 'default' | 'success' | 'brand'

export type RevenueKpi = {
  id: string
  label: string
  value: string
  note: string
  tone: RevenueKpiTone
}

export type RevenueBarTone = 'brand' | 'brand-container' | 'secondary' | 'warning'

export type RevenueBar = {
  id: string
  label: string
  value: string
  width: string
  tone: RevenueBarTone
}

export type LedgerRow = {
  month: string
  subscriptions: string
  boosts: string
  leadFees: string
  commissions: string
  total: string
  growth: string
}

export const REVENUE_ANALYTICS_NOTICE =
  'Illustrative sample marketplace revenue metrics for demonstration.'
export const REVENUE_ANALYTICS_BADGE = 'Illustrative'
export const REVENUE_ANALYTICS_OVERLINE = 'Marketplace Performance'
export const REVENUE_ANALYTICS_TITLE = 'Revenue Analytics'
export const REVENUE_ANALYTICS_FILTER_TITLE =
  'Demo only — filter selection does not change the illustrative values'

export const REVENUE_ANALYTICS_PERIOD_OPTIONS = [
  'Q3 FY 2024–25',
  'Last 30 Days',
  'FY 2024–25 YTD',
] as const

export const REVENUE_ANALYTICS_CITY_OPTIONS = [
  'All Cities (India)',
  'Mumbai MMR',
  'Bengaluru',
  'Delhi NCR',
] as const

export const REVENUE_ANALYTICS_KPIS: ReadonlyArray<RevenueKpi> = [
  {
    id: 'mrr',
    label: 'Monthly Recurring (MRR)',
    value: '₹28.40 L',
    note: '+14.2% MoM · 412 active plans',
    tone: 'success',
  },
  {
    id: 'featured-revenue',
    label: 'Featured Listing Revenue',
    value: '₹14.85 L',
    note: '+21.0% MoM · 398 boosts',
    tone: 'success',
  },
  {
    id: 'lead-fees',
    label: 'Qualified Lead Fees',
    value: '₹9.20 L',
    note: '+9.6% MoM · 1,840 leads',
    tone: 'success',
  },
  {
    id: 'net-commission',
    label: 'Net Commission Revenue',
    value: '₹64.50 L',
    note: '55.1% of total Q3 revenue',
    tone: 'brand',
  },
]

export const REVENUE_STREAMS_TOTAL = 'Total: ₹1.17 Cr'

export const REVENUE_STREAMS: ReadonlyArray<RevenueBar> = [
  {
    id: 'commissions',
    label: 'Transaction Commissions',
    value: '₹64.50 L (55%)',
    width: '55%',
    tone: 'brand',
  },
  {
    id: 'subscriptions',
    label: 'Broker Subscriptions',
    value: '₹28.40 L (24%)',
    width: '24%',
    tone: 'brand-container',
  },
  {
    id: 'boosts',
    label: 'Featured Listing Boosts',
    value: '₹14.85 L (13%)',
    width: '13%',
    tone: 'secondary',
  },
  {
    id: 'lead-packs',
    label: 'Qualified Buyer Lead Packs',
    value: '₹9.20 L (8%)',
    width: '8%',
    tone: 'warning',
  },
]

export const TOP_CITIES_TITLE = 'Top Cities by Revenue'
export const TOP_CITIES_NOTE = 'India Launch Markets'

export const TOP_CITIES: ReadonlyArray<RevenueBar> = [
  { id: 'mumbai', label: 'Mumbai MMR', value: '₹44.20 L', width: '88%', tone: 'brand' },
  { id: 'bengaluru', label: 'Bengaluru', value: '₹29.80 L', width: '60%', tone: 'brand' },
  {
    id: 'delhi-ncr',
    label: 'Delhi NCR (Gurugram & Noida)',
    value: '₹24.10 L',
    width: '48%',
    tone: 'brand',
  },
  { id: 'hyderabad-pune', label: 'Hyderabad & Pune', value: '₹18.85 L', width: '38%', tone: 'brand' },
]

export const LEDGER_TITLE = 'Monthly Revenue Ledger (Illustrative)'
export const LEDGER_NOTE = 'All figures in INR (excl. GST)'

export const LEDGER_HEADERS = [
  'Month',
  'Subscriptions',
  'Featured Boosts',
  'Lead Fees',
  'Commissions',
  'Total Revenue',
  'MoM Growth',
] as const

/*
 * Exact illustrative ledger values from revenue_revenue_analytics/code.html.
 * These figures are demonstration UI content only and are not actual Nivas
 * business results or confirmed future subscription-model requirements.
 */
export const LEDGER_ROWS: ReadonlyArray<LedgerRow> = [
  {
    month: 'November 2024',
    subscriptions: '₹28.40 L',
    boosts: '₹14.85 L',
    leadFees: '₹9.20 L',
    commissions: '₹64.50 L',
    total: '₹1.17 Cr',
    growth: '+15.8%',
  },
  {
    month: 'October 2024',
    subscriptions: '₹24.90 L',
    boosts: '₹12.25 L',
    leadFees: '₹8.40 L',
    commissions: '₹55.45 L',
    total: '₹1.01 Cr',
    growth: '+11.0%',
  },
  {
    month: 'September 2024',
    subscriptions: '₹22.10 L',
    boosts: '₹10.80 L',
    leadFees: '₹7.60 L',
    commissions: '₹50.50 L',
    total: '₹91.00 L',
    growth: '+8.4%',
  },
]
