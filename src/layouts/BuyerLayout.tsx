import { Outlet } from 'react-router-dom'
import { DashboardShell } from '../components/domain/DashboardShell'

const NAV = [
  { label: 'Dashboard', to: '/buyer/dashboard', icon: 'dashboard', end: true },
  { label: 'Browse properties', to: '/properties', icon: 'search' },
] as const

export function BuyerLayout() {
  return (
    <DashboardShell title="Buyer dashboard" subtitle="Nivas marketplace" nav={NAV}>
      <Outlet />
    </DashboardShell>
  )
}
