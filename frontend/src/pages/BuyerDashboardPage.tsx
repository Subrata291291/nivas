import { useState } from 'react'
import { BuyerDashboardOverview } from '../components/buyer-dashboard/BuyerDashboardOverview'
import { BuyerDashboardPanels } from '../components/buyer-dashboard/BuyerDashboardPanels'
import { BuyerDashboardTabs } from '../components/buyer-dashboard/BuyerDashboardTabs'
import type { BuyerModuleId } from '../data/buyerDashboard'

export function BuyerDashboardPage() {
  const [active, setActive] = useState<BuyerModuleId>('overview')

  return (
    <div className="-mt-4 flex flex-col gap-6">
      <BuyerDashboardTabs active={active} onChange={setActive} />
      {active === 'overview' ? (
        <BuyerDashboardOverview onJump={setActive} />
      ) : (
        <BuyerDashboardPanels active={active} />
      )}
    </div>
  )
}
