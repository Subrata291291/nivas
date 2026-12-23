import { Outlet } from 'react-router-dom'
import { DashboardShell } from '../components/domain/DashboardShell'

const NAV = [
  { label: 'Overview', to: '/seller/dashboard', icon: 'dashboard', end: true },
  { label: 'Add property', to: '/seller/properties/new', icon: 'add_home_work' },
  { label: 'Listing plans', to: '/seller/billing/plans', icon: 'sell' },
  { label: 'Subscription', to: '/seller/billing/subscription', icon: 'workspace_premium' },
  { label: 'Featured boosts', to: '/seller/billing/featured', icon: 'rocket_launch' },
  { label: 'Payment history', to: '/seller/billing/payments', icon: 'receipt_long' },
] as const

export function SellerLayout() {
  return (
    <DashboardShell title="Seller & broker hub" subtitle="Listings, leads and billing" nav={NAV}>
      <Outlet />
    </DashboardShell>
  )
}
