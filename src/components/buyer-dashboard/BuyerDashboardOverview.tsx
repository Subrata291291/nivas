import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  BUYER_KPIS,
  RECENT_INQUIRIES,
  UPCOMING_VISITS,
} from '../../data/buyerDashboard'
import type { BuyerModuleId } from '../../data/buyerDashboard'
import { cx } from '../../lib/cx'
import {
  BUYER_CARD,
  BUYER_CARD_HEADER,
  StatusBadge,
} from './buyerDashboardShared'

const KPI_NOTE_TONES = {
  brand: 'text-brand',
  success: 'text-success',
  neutral: 'text-muted',
} as const

function JumpButton({
  children,
  onClick,
}: {
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-label-md font-label text-brand hover:underline"
    >
      {children}
    </button>
  )
}

export function BuyerDashboardOverview({
  onJump,
}: {
  onJump: (id: BuyerModuleId) => void
}) {
  return (
    <section
      id="buyer-panel-overview"
      role="tabpanel"
      aria-labelledby="buyer-tab-overview"
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg-mobile text-content lg:text-headline-lg">
            Welcome back, Demo Buyer
          </h1>
          <p className="mt-0.5 text-body-md text-muted">
            Track your saved homes, verified inquiries, and upcoming property visits.
          </p>
        </div>
        <Link
          to="/properties"
          className="inline-flex items-center gap-2 rounded bg-brand px-4 py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            search
          </span>
          <span>Find properties</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {BUYER_KPIS.map((kpi) => (
          <div key={kpi.label} className={`${BUYER_CARD} flex flex-col gap-1.5 p-5`}>
            <span className="font-label text-label-md text-muted">{kpi.label}</span>
            <span className="font-headline text-display-md-mobile tabular-nums text-content">
              {kpi.value}
            </span>
            <span className={cx('text-body-sm', KPI_NOTE_TONES[kpi.tone])}>{kpi.note}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className={`${BUYER_CARD} overflow-hidden lg:col-span-7`}>
          <div className={BUYER_CARD_HEADER}>
            <h2 className="font-title text-title-md text-content">Recent inquiries &amp; status</h2>
            <JumpButton onClick={() => onJump('inquiries')}>View all</JumpButton>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-low font-label text-label-md text-muted">
                  <th className="px-5 py-3">Property</th>
                  <th className="px-5 py-3">Submitted</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-body-md">
                {RECENT_INQUIRIES.map((item) => (
                  <tr key={item.property}>
                    <td className="px-5 py-3.5">
                      <p className="font-title text-title-sm text-content">{item.property}</p>
                      <p className="text-body-sm text-muted">{item.location}</p>
                    </td>
                    <td className="px-5 py-3.5 text-body-sm tabular-nums text-muted">
                      {item.submitted}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge tone={item.tone}>{item.status}</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={`${BUYER_CARD} flex flex-col gap-4 p-5 lg:col-span-5`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-title text-title-md text-content">Upcoming property visits</h2>
            <JumpButton onClick={() => onJump('visits')}>Manage</JumpButton>
          </div>
          <div className="flex flex-col gap-3">
            {UPCOMING_VISITS.map((visit) => (
              <div
                key={visit.time}
                className="flex flex-col gap-2 rounded border border-border bg-surface-low p-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-label text-label-md tabular-nums text-brand">
                    {visit.time}
                  </span>
                  <StatusBadge tone={visit.tone} compact>
                    {visit.status}
                  </StatusBadge>
                </div>
                <p className="font-title text-title-sm text-content">{visit.property}</p>
                <p className="text-body-sm text-muted">{visit.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
