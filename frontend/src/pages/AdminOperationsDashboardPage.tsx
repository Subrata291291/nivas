import { useState } from 'react'
import { OperationsOverview } from '../components/admin-operations/OperationsOverview'
import { OperationsPanels } from '../components/admin-operations/OperationsPanels'
import { OperationsTabs } from '../components/admin-operations/OperationsTabs'
import type { OperationModuleId } from '../data/adminOperations'

export function AdminOperationsDashboardPage() {
  const [active, setActive] = useState<OperationModuleId>('overview')

  return (
    <div className="-mt-4 flex flex-col gap-6 lg:-mx-2">
      <OperationsTabs active={active} onChange={setActive} />
      {active === 'overview' ? (
        <OperationsOverview onJump={setActive} />
      ) : (
        <OperationsPanels active={active} />
      )}
    </div>
  )
}
