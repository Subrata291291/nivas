import type { ReactNode } from 'react'
import {
  LATEST_LEADS,
  SELLER_KPIS,
  TOP_LISTINGS,
} from '../../data/sellerBrokerDashboard'
import type { SellerModuleId } from '../../data/sellerBrokerDashboard'
import { cx } from '../../lib/cx'
import { SELLER_CARD, SELLER_TABLE_HEAD, StatusBadge } from './sellerDashboardShared'

const KPI_NOTE_TONES = {
  brand: 'text-brand',
  success: 'text-success',
  neutral: 'text-muted',
} as const

function JumpButton({
  children,
  onClick,
  primary = false,
}: {
  children: ReactNode
  onClick: () => void
  primary?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'font-label transition-colors duration-state-change',
        primary
          ? 'inline-flex items-center gap-2 rounded bg-brand px-4 py-2.5 text-label-lg text-on-brand hover:bg-brand-hover'
          : 'text-label-md text-brand hover:underline',
      )}
    >
      {primary ? (
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          add_home
        </span>
      ) : null}
      {children}
    </button>
  )
}

export function SellerBrokerOverview({
  onJump,
}: {
  onJump: (id: SellerModuleId) => void
}) {
  return (
    <section
      id="seller-panel-overview"
      role="tabpanel"
      aria-labelledby="seller-tab-overview"
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg-mobile text-content lg:text-headline-lg">
            Broker &amp; Seller Overview
          </h1>
          <p className="mt-0.5 text-body-md text-muted">
            Listing approvals, performance metrics, qualified buyer leads, and subscription status.
          </p>
        </div>
        <JumpButton primary onClick={() => onJump('add-property')}>
          Add new property
        </JumpButton>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SELLER_KPIS.map((kpi) => (
          <div key={kpi.label} className={`${SELLER_CARD} flex flex-col gap-1 p-5`}>
            <div className="flex items-center justify-between gap-3">
              <span className="font-label text-label-md text-muted">{kpi.label}</span>
              {'badge' in kpi && kpi.badge ? (
                <StatusBadge tone={kpi.tone ?? 'neutral'} compact>
                  {kpi.badge}
                </StatusBadge>
              ) : null}
            </div>
            <span
              className={cx(
                'font-headline tabular-nums text-content',
                'compactValue' in kpi && kpi.compactValue
                  ? 'mt-1 text-headline-sm'
                  : 'text-display-md-mobile',
              )}
            >
              {kpi.value}
            </span>
            <span
              className={cx(
                'text-body-sm',
                KPI_NOTE_TONES[
                  'noteTone' in kpi ? kpi.noteTone : 'neutral'
                ],
              )}
            >
              {kpi.note}
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className={`${SELLER_CARD} overflow-hidden lg:col-span-7`}>
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 className="font-title text-title-md text-content">Top listing performance</h2>
            <JumpButton onClick={() => onJump('properties')}>Manage all</JumpButton>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className={SELLER_TABLE_HEAD}>
                  <th className="px-5 py-3">Property</th>
                  <th className="px-5 py-3">Views</th>
                  <th className="px-5 py-3">Leads</th>
                  <th className="px-5 py-3">Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-body-md">
                {TOP_LISTINGS.map((item) => (
                  <tr key={item.title}>
                    <td className="px-5 py-3.5">
                      <p className="font-title text-title-sm text-content">{item.title}</p>
                      <p
                        className={cx(
                          'text-body-sm',
                          item.tone === 'error' ? 'text-error' : 'text-muted',
                        )}
                      >
                        {item.detail}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">{item.views}</td>
                    <td className="px-5 py-3.5 tabular-nums">{item.leads}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge tone={item.tone}>{item.status}</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={`${SELLER_CARD} flex flex-col gap-4 p-5 lg:col-span-5`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-title text-title-md text-content">Latest qualified leads</h2>
            <JumpButton onClick={() => onJump('leads')}>View all</JumpButton>
          </div>
          <div className="flex flex-col gap-3">
            {LATEST_LEADS.map((lead) => (
              <div
                key={lead.name}
                className="flex flex-col gap-1.5 rounded border border-border bg-surface-low p-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-title text-title-sm text-content">{lead.name}</span>
                  <StatusBadge tone={lead.tone} compact>
                    {lead.status}
                  </StatusBadge>
                </div>
                <p className="text-body-sm text-muted">{lead.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
