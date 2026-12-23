export const SELLER_MODULES = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'properties', label: 'My properties', icon: 'home_work' },
  { id: 'leads', label: 'Buyer leads', icon: 'group' },
  { id: 'plans', label: 'Plans & featured', icon: 'workspace_premium' },
  { id: 'payments', label: 'Payment history', icon: 'receipt_long' },
  { id: 'verification', label: 'Profile & KYC', icon: 'verified_user' },
] as const

export type SellerModuleId = (typeof SELLER_MODULES)[number]['id']
export type SellerBadgeTone = 'success' | 'info' | 'warning' | 'error' | 'neutral'
