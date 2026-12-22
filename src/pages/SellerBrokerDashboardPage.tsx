import { useState } from 'react'
import { SellerBrokerOverview } from '../components/seller-dashboard/SellerBrokerOverview'
import { SellerBrokerPanels } from '../components/seller-dashboard/SellerBrokerPanels'
import { SellerBrokerTabs } from '../components/seller-dashboard/SellerBrokerTabs'
import type { SellerModuleId } from '../data/sellerBrokerDashboard'

export function SellerBrokerDashboardPage() {
  const [active, setActive] = useState<SellerModuleId>('overview')

  return (
    <div className="-mt-4 flex flex-col gap-6">
      <SellerBrokerTabs active={active} onChange={setActive} />
      {active === 'overview' ? (
        <SellerBrokerOverview onJump={setActive} />
      ) : (
        <SellerBrokerPanels active={active} onJump={setActive} />
      )}
    </div>
  )
}
