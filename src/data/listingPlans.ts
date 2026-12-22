export type BillingCycle = 'monthly' | 'annual'

export type BillingCycleOption = {
  id: BillingCycle
  label: string
  period: string
  savingsBadge?: string
}

export const LISTING_PLAN_BANNER =
  'Illustrative sample pricing for demonstration — all rates shown exclude 18% GST and are subject to onboarding confirmation.'
export const LISTING_PLAN_BANNER_BADGE = 'Sample Pricing'
export const LISTING_PLAN_OVERLINE = 'Partner Plans & Quotas'
export const LISTING_PLAN_TITLE = 'Listing Plans'
export const LISTING_PLAN_SUBTITLE =
  'Scale your property portfolio, unlock priority qualified buyer leads, and boost high-value listings across India.'
export const LISTING_PLAN_SECTION_LABEL = 'Listing plan tiers'

export const BILLING_CYCLES: ReadonlyArray<BillingCycleOption> = [
  {
    id: 'monthly',
    label: 'Monthly',
    period: '/ month',
  },
  {
    id: 'annual',
    label: 'Annual',
    period: '/ mo (billed annually)',
    savingsBadge: 'Save 20%',
  },
]

export type PlanFeature = {
  lead?: string
  text: string
  included: boolean
}

export type PlanCtaTone = 'neutral' | 'outline' | 'soft' | 'primary'

export type ListingPlan = {
  id: string
  name: string
  badge: string
  badgeTone: 'neutral' | 'success' | 'highlight'
  description: string
  monthlyPrice: string
  annualPrice: string
  note: string
  features: ReadonlyArray<PlanFeature>
  action:
    | { kind: 'button'; label: string; tone: PlanCtaTone }
    | { kind: 'link'; label: string; tone: PlanCtaTone; to: string }
}

/**
 * All plan names, prices, notes, badges, features and CTA wording below are
 * transcribed from the exact illustrative Stitch `revenue_listing_plans` screen.
 * No plan, discount, quota or benefit has been added.
 */
export const LISTING_PLANS: ReadonlyArray<ListingPlan> = [
  {
    id: 'free',
    name: 'Free',
    badge: 'Owner Starter',
    badgeTone: 'neutral',
    description: 'For individual owners testing a single residential listing.',
    monthlyPrice: '₹0',
    annualPrice: '₹0',
    note: '30-day listing validity · Illustrative',
    features: [
      { lead: 'Up to 2', text: 'active listings', included: true },
      { text: 'No featured listing credits', included: false },
      { text: 'Standard email inquiry alerts', included: true },
      { text: '30-day subscription duration', included: true },
    ],
    action: { kind: 'button', label: 'Downgrade to Free', tone: 'neutral' },
  },
  {
    id: 'basic',
    name: 'Basic',
    badge: 'Solo Broker',
    badgeTone: 'neutral',
    description: 'Built for independent brokers managing local neighbourhood inventory.',
    monthlyPrice: '₹2,499',
    annualPrice: '₹1,999',
    note: 'Billed monthly or annually · Illustrative',
    features: [
      { lead: 'Up to 10', text: 'active listings', included: true },
      { lead: '1 Featured Boost', text: '/ month (7 days)', included: true },
      { text: 'Up to 20 verified buyer leads / mo', included: true },
      { text: 'Monthly / Annual duration', included: true },
    ],
    action: { kind: 'button', label: 'Switch to Basic', tone: 'outline' },
  },
  {
    id: 'professional',
    name: 'Professional',
    badge: 'Current Plan',
    badgeTone: 'success',
    description: 'For active luxury brokers closing multi-crore mandates faster.',
    monthlyPrice: '₹6,999',
    annualPrice: '₹5,599',
    note: 'Renews 14 Nov 2025 · Illustrative',
    features: [
      { lead: 'Up to 35', text: 'active listings', included: true },
      { lead: '5 Featured Boosts', text: '/ month (15 days)', included: true },
      { lead: '60 Priority Qualified Leads', text: '/ mo', included: true },
      { text: 'Annual or Monthly · RERA Badge', included: true },
    ],
    action: {
      kind: 'link',
      label: 'Manage Current Plan',
      tone: 'soft',
      to: '/seller/billing/subscription',
    },
  },
  {
    id: 'agency',
    name: 'Agency',
    badge: 'Best for Teams',
    badgeTone: 'highlight',
    description: 'Full-scale brokerage suite with multi-agent routing and homepage hero slots.',
    monthlyPrice: '₹18,999',
    annualPrice: '₹15,199',
    note: 'Up to 10 team seats · Illustrative',
    features: [
      { lead: 'Unlimited', text: 'active listings', included: true },
      { lead: '15 Featured Boosts', text: '+ Homepage Slot', included: true },
      { lead: 'Unlimited', text: 'Qualified Leads + CRM API', included: true },
      { text: 'Annual / Quarterly · Dedicated Manager', included: true },
    ],
    action: { kind: 'button', label: 'Upgrade to Agency', tone: 'primary' },
  },
]

export type ComparisonTone = 'default' | 'muted' | 'brand' | 'semibold'

export type ComparisonValue = {
  text: string
  tone?: ComparisonTone
}

export type ComparisonRow = {
  feature: string
  values: ReadonlyArray<ComparisonValue>
}

export const COMPARISON_TITLE = 'Plan Capability Comparison'
export const COMPARISON_DESCRIPTION =
  'Detailed breakdown of listing quotas, featured placement, and buyer lead access.'
export const COMPARISON_NOTE = 'Illustrative specifications'
export const COMPARISON_HEADERS = [
  'Feature',
  'Free',
  'Basic',
  'Professional',
  'Agency',
] as const

export const COMPARISON_ROWS: ReadonlyArray<ComparisonRow> = [
  {
    feature: 'Active Listing Limit',
    values: [
      { text: '2' },
      { text: '10' },
      { text: '35', tone: 'brand' },
      { text: 'Unlimited', tone: 'semibold' },
    ],
  },
  {
    feature: 'Featured Listing Credits',
    values: [
      { text: '—', tone: 'muted' },
      { text: '1 / mo (7 days)' },
      { text: '5 / mo (15 days)', tone: 'brand' },
      { text: '15 / mo + Homepage' },
    ],
  },
  {
    feature: 'Qualified Buyer Lead Access',
    values: [
      { text: 'Standard Alerts' },
      { text: '20 Verified / mo' },
      { text: '60 Priority / mo', tone: 'brand' },
      { text: 'Unlimited + Routing' },
    ],
  },
  {
    feature: 'Subscription Duration',
    values: [
      { text: '30 Days' },
      { text: 'Monthly / Annual' },
      { text: 'Monthly / Annual', tone: 'brand' },
      { text: 'Quarterly / Annual' },
    ],
  },
  {
    feature: 'Verified RERA & Agency Badge',
    values: [
      { text: 'No', tone: 'muted' },
      { text: 'Yes' },
      { text: 'Yes + Priority', tone: 'brand' },
      { text: 'Yes + Branded Storefront' },
    ],
  },
]

export const LISTING_PLAN_CTA_TITLE =
  'Demo only — no payment, subscription change, or charge is connected'
export const LISTING_PLAN_TOAST_TITLE =
  'Demo only — no plan was activated and no payment was processed'

export function listingPlanToastMessage(planName: string): string {
  return `${planName} plan selected (illustrative preview — no charge applied).`
}
