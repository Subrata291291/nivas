import { Outlet } from 'react-router-dom'
import { DashboardShell } from '../components/domain/DashboardShell'

const NAV = [
  { label: 'Overview', to: '/admin/dashboard', icon: 'dashboard', end: true },
  { label: 'Lead CRM', to: '/admin/leads', icon: 'group' },
  { label: 'Commissions', to: '/admin/commissions', icon: 'payments' },
  { label: 'Revenue', to: '/admin/revenue', icon: 'analytics' },
] as const

export function AdminLayout() {
  return (
    <DashboardShell
      title="Nivas admin"
      subtitle="Marketplace operations"
      nav={NAV}
      inverse
    >
      <Outlet />
    </DashboardShell>
  )
}
