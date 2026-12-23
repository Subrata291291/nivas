import {
  OPERATION_KPIS,
  OVERVIEW_APPROVALS,
  OVERVIEW_RELEASES,
} from '../../data/adminOperations'
import type { KpiTone, OperationModuleId } from '../../data/adminOperations'
import { cx } from '../../lib/cx'
import {
  DemoNote,
  OPERATIONS_CARD,
  OPERATIONS_CARD_HEADER,
  OperationsActionButton,
  OperationsJumpButton,
  OperationsTable,
  StatusBadge,
} from './operationsShared'

const KPI_TONES: Record<KpiTone, string> = {
  default: 'text-content',
  success: 'text-success',
  warning: 'text-warning',
  brand: 'text-brand',
}

export function OperationsOverview({
  onJump,
}: {
  onJump: (id: OperationModuleId) => void
}) {
  return (
    <section
      id="ops-panel-overview"
      role="tabpanel"
      aria-labelledby="ops-tab-overview"
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-md text-content">
            Marketplace Operations Overview
          </h1>
          <p className="text-body-sm text-muted">
            Demo snapshot of inventory, moderation queue, lead pipeline, and commission ledger.
          </p>
        </div>
        <span className="rounded border border-border bg-surface-lowest px-3 py-1.5 font-label text-label-md text-muted">
          India · Multi-City Demo
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {OPERATION_KPIS.map((kpi) => (
          <div
            key={kpi.label}
            className={`${OPERATIONS_CARD} flex flex-col gap-1 p-4`}
          >
            <span className="font-label text-label-md text-muted">{kpi.label}</span>
            <span
              className={cx('font-headline text-headline-sm tabular-nums', KPI_TONES[kpi.tone])}
            >
              {kpi.value}
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className={`${OPERATIONS_CARD} overflow-hidden lg:col-span-7`}>
          <div className={OPERATIONS_CARD_HEADER}>
            <h2 className="font-title text-title-sm text-content">
              Pending property approvals (38)
            </h2>
            <OperationsJumpButton onClick={() => onJump('approvals')}>
              Open queue
            </OperationsJumpButton>
          </div>
          <OperationsTable
            minWidth={620}
            rightAlignedColumns={[3]}
            headers={['Property & Private Address', 'Seller / Broker', 'RERA', 'Action']}
            rows={OVERVIEW_APPROVALS.map((item) => [
              <div key={item.id}>
                <p className="font-title text-content">{item.property}</p>
                <p className="text-muted">{item.address}</p>
              </div>,
              item.broker,
              <span key={item.rera} className="font-mono text-mono-sm">
                {item.rera}
              </span>,
              <OperationsActionButton key={`${item.id}-action`}>Approve</OperationsActionButton>,
            ])}
          />
          <div className="px-4 py-2">
            <DemoNote />
          </div>
        </div>

        <div className={`${OPERATIONS_CARD} overflow-hidden lg:col-span-5`}>
          <div className={OPERATIONS_CARD_HEADER}>
            <h2 className="font-title text-title-sm text-content">
              Recent lead &amp; contact releases
            </h2>
            <OperationsJumpButton onClick={() => onJump('leads')}>All leads</OperationsJumpButton>
          </div>
          <div className="divide-y divide-border text-body-sm">
            {OVERVIEW_RELEASES.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-title text-content">{item.title}</p>
                  <p className="break-words text-muted">{item.contact}</p>
                </div>
                <StatusBadge tone={item.tone}>{item.badge}</StatusBadge>
              </div>
            ))}
          </div>
          <div className="px-4 py-2">
            <DemoNote />
          </div>
        </div>
      </div>
    </section>
  )
}
