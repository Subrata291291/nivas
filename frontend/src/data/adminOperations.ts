export const OPERATION_MODULES = [
  { id: 'overview', label: 'Overview', icon: 'dashboard', group: 'Core' },
  { id: 'properties', label: 'Property Management', icon: 'apartment', group: 'Core' },
  { id: 'approvals', label: 'Pending Approvals', icon: 'pending_actions', group: 'Core' },
  { id: 'buyers', label: 'Buyer Management', icon: 'person_search', group: 'Directory' },
  { id: 'sellers', label: 'Seller Management', icon: 'real_estate_agent', group: 'Directory' },
  { id: 'brokers', label: 'Broker Management', icon: 'badge', group: 'Directory' },
  { id: 'leads', label: 'Lead Management', icon: 'group', group: 'Revenue & Pipeline' },
  { id: 'deals', label: 'Deal Management', icon: 'handshake', group: 'Revenue & Pipeline' },
  { id: 'commissions', label: 'Commission Management', icon: 'payments', group: 'Revenue & Pipeline' },
  { id: 'subscriptions', label: 'Subscriptions', icon: 'card_membership', group: 'Revenue & Pipeline' },
  { id: 'plans', label: 'Listing Plans', icon: 'sell', group: 'Revenue & Pipeline' },
  { id: 'payments', label: 'Payment Records', icon: 'receipt_long', group: 'Revenue & Pipeline' },
  { id: 'analytics', label: 'Reports & Analytics', icon: 'analytics', group: 'System' },
  { id: 'settings', label: 'Settings', icon: 'settings', group: 'System' },
] as const

export type OperationModuleId = (typeof OPERATION_MODULES)[number]['id']

export type KpiTone = 'default' | 'success' | 'warning' | 'brand'

export const OPERATION_KPIS: ReadonlyArray<{
  label: string
  value: string
  tone: KpiTone
}> = [
  { label: 'Total properties', value: '14,820', tone: 'default' },
  { label: 'Active listings', value: '12,410', tone: 'success' },
  { label: 'Pending approvals', value: '38', tone: 'warning' },
  { label: 'Total buyers', value: '48,920', tone: 'default' },
  { label: 'Total brokers', value: '1,254', tone: 'default' },
  { label: 'New leads (7d)', value: '312', tone: 'default' },
  { label: 'Qualified leads', value: '148', tone: 'brand' },
  { label: 'Deals in progress', value: '64', tone: 'default' },
  { label: 'Commission earned', value: '₹42.8 L', tone: 'success' },
  { label: 'Pending commission', value: '₹11.4 L', tone: 'warning' },
]

export const OVERVIEW_APPROVALS = [
  {
    id: 'ops-approval-1',
    property: 'Demo 4 BHK Duplex',
    address: 'Synthetic address · Demo District',
    broker: 'Demo Realty West',
    rera: 'DEMO-RERA-0001',
  },
  {
    id: 'ops-approval-2',
    property: 'Demo 3 BHK Villa',
    address: 'Synthetic address · Demo Quarter',
    broker: 'Demo Owner 02',
    rera: 'DEMO-RERA-0002',
  },
] as const

export const OVERVIEW_RELEASES = [
  {
    id: 'ops-release-1',
    title: 'Demo Buyer 01 → Demo Realty West',
    contact: 'Synthetic contact · no real number · buyer01@example.invalid',
    badge: 'Qualified',
    tone: 'success',
  },
  {
    id: 'ops-release-2',
    title: 'Demo Buyer 02 → Demo Homes East',
    contact: 'Synthetic contact · no real number · buyer02@example.invalid',
    badge: 'Released',
    tone: 'info',
  },
] as const

export const PROPERTY_ROWS = [
  {
    id: 'DEMO-1042',
    property: 'Demo 3 BHK Residence',
    address: 'Synthetic address · Demo District',
    city: 'Demo City A',
    price: '₹4.65 Cr',
    status: 'Active',
  },
  {
    id: 'DEMO-1043',
    property: 'Demo 4 BHK Villa',
    address: 'Synthetic address · Demo Quarter',
    city: 'Demo City B',
    price: '₹5.90 Cr',
    status: 'Active',
  },
] as const

export const APPROVAL_ROWS = [
  {
    property: 'Demo 4 BHK Duplex',
    address: 'Synthetic address · Demo District',
    rera: 'DEMO-RERA-0001',
    submittedBy: 'Demo Realty West',
  },
] as const

export const BUYER_ROWS = [
  {
    name: 'Demo Buyer 01',
    contact: 'Synthetic contact · no real number · buyer01@example.invalid',
    city: 'Demo City A, Demo City C',
    inquiries: '3',
    status: 'Verified',
  },
  {
    name: 'Demo Buyer 02',
    contact: 'Synthetic contact · no real number · buyer02@example.invalid',
    city: 'Demo City B',
    inquiries: '5',
    status: 'Verified',
  },
] as const

export const SELLER_ROWS = [
  {
    name: 'Demo Owner 01',
    contact: 'Synthetic contact · no real number · owner01@example.invalid',
    listings: '2',
    status: 'KYC Approved',
  },
] as const

export const BROKER_ROWS = [
  {
    agency: 'Demo Realty West',
    rera: 'DEMO-RERA-AGENCY-01',
    contact: 'Synthetic contact · no real number',
    plan: 'Pro Agency',
    status: 'Verified',
  },
] as const

export const LEAD_ROWS = [
  {
    id: 'DEMO-LD-841',
    buyer: 'Demo Buyer 01 (synthetic contact)',
    broker: 'Demo Realty West',
    fee: '₹1,500',
    status: 'Qualified',
  },
] as const

export const DEAL_ROWS = [
  {
    id: 'DEMO-DL-409',
    property: 'Demo 3 BHK Residence',
    value: '₹4.55 Cr',
    stage: 'Agreement Drafted',
  },
] as const

export const COMMISSION_ROWS = [
  {
    id: 'DEMO-DL-409',
    broker: 'Demo Realty West',
    fee: '₹4,55,000',
    status: 'Pending Escrow',
  },
] as const

export const SUBSCRIPTION_ROWS = [
  {
    agency: 'Demo Realty West',
    plan: 'Pro Agency',
    mrr: '₹9,999',
    renewal: '28 Dec 2026',
  },
] as const

export const LISTING_PLANS = [
  { name: 'Featured Boost (30d)', price: '₹4,999' },
  { name: 'Pro Agency Monthly', price: '₹9,999' },
  { name: 'Enterprise Brokerage', price: '₹24,999' },
] as const

export const PAYMENT_ROWS = [
  {
    invoice: 'DEMO-INV-1104',
    account: 'Demo Realty West',
    type: 'Subscription',
    amount: '₹9,999',
    status: 'Settled',
  },
] as const

export const CITY_INVENTORY = [
  { name: 'Demo City A', value: '4,180', width: '80%' },
  { name: 'Demo City B', value: '3,640', width: '75%' },
  { name: 'Demo City C', value: '3,120', width: '60%' },
] as const

export const PLATFORM_SETTINGS = [
  { id: 'rera', label: 'Enforce RERA verification before approval', checked: true },
  { id: 'mask', label: 'Mask seller contact details on public pages', checked: true },
  { id: 'global', label: 'Enable international expansion markets (UAE, Singapore)', checked: false },
] as const
