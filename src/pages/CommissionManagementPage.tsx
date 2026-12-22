import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  COMMISSION_BANNER,
  COMMISSION_KPIS,
  COMMISSION_RECORDS,
  STATUS_OPTIONS,
} from '../data/commissionManagement'
import type { CommissionRecord, CommissionStatus } from '../data/commissionManagement'
import { cx } from '../lib/cx'

const CARD = 'rounded-lg border border-border bg-surface-lowest'
const OVERLINE = 'font-label text-label-sm uppercase tracking-wider text-muted'

const KPI_VALUE_TONE: Record<(typeof COMMISSION_KPIS)[number]['tone'], string> = {
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
  neutral: 'text-content',
}

const KPI_NOTE_TONE: Record<(typeof COMMISSION_KPIS)[number]['tone'], string> = {
  success: 'text-success',
  warning: 'text-muted',
  error: 'text-muted',
  neutral: 'text-muted',
}

const STATUS_BADGE: Record<CommissionStatus, string> = {
  Received: 'bg-success-container text-on-success-container',
  'In Escrow': 'bg-brand-soft text-on-brand-soft',
  Pending: 'bg-warning-container text-on-warning-container',
  Overdue: 'bg-error-container text-on-error-container',
}

function recordText(record: CommissionRecord): string {
  return [
    record.property,
    record.location,
    record.broker,
    record.firm,
    record.dealValue,
    record.commissionRate,
    record.commissionAmount,
    record.status,
    record.dueDate,
    record.receivedDate,
  ]
    .join(' ')
    .toLowerCase()
}

export function CommissionManagementPage() {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')

  const visibleRecords = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return COMMISSION_RECORDS.filter((record) => {
      const matchesQuery = needle.length === 0 || recordText(record).includes(needle)
      const matchesStatus = status === 'all' || record.status === status
      return matchesQuery && matchesStatus
    })
  }, [query, status])

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 rounded-md border border-border bg-warning-container px-4 py-3 text-on-warning-container sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">
            info
          </span>
          <p className="font-body text-body-md font-medium">{COMMISSION_BANNER}</p>
        </div>
        <span className="self-start rounded-full bg-surface-lowest px-2.5 py-1 font-label text-label-sm uppercase tracking-wider text-content sm:self-center">
          Illustrative
        </span>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className={cx(OVERLINE, 'mb-1 text-brand')}>Admin Finance &amp; Escrow</p>
          <h1 className="font-headline text-headline-lg text-content">Commission Management</h1>
        </div>
        <Link
          to="/admin/revenue"
          title="Demo only — opens the existing revenue analytics preview"
          className="inline-flex items-center gap-2 self-start rounded border border-border bg-surface-lowest px-4 py-2 font-label text-label-lg font-medium text-content transition-colors duration-state-change hover:bg-surface-low sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            analytics
          </span>
          View Revenue Analytics
        </Link>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Commission summary">
        {COMMISSION_KPIS.map((kpi) => (
          <div key={kpi.label} className={`${CARD} p-5`}>
            <p className={OVERLINE}>{kpi.label}</p>
            <p className={cx('mt-2 font-headline text-headline-md tabular-nums', KPI_VALUE_TONE[kpi.tone])}>
              {kpi.value}
            </p>
            <p className={cx('mt-1 font-body text-body-sm', KPI_NOTE_TONE[kpi.tone])}>{kpi.note}</p>
          </div>
        ))}
      </section>

      <section
        className={`${CARD} flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between`}
        aria-label="Commission search and filters"
      >
        <div className="relative w-full max-w-md flex-1">
          <span
            className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-muted"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="commSearch"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search property or broker..."
            aria-label="Search property or broker"
            className="w-full rounded border border-border bg-page py-2 pl-9 pr-3 font-body text-body-md text-content focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <select
            id="commStatusFilter"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            aria-label="Filter by payment status"
            className="rounded border border-border bg-page px-3 py-2 font-body text-body-md text-content"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className={`${CARD} overflow-hidden`} aria-label="Commission ledger">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-surface-low font-label text-label-sm uppercase tracking-wider text-muted">
                <th scope="col" className="px-5 py-3.5 font-semibold">Property</th>
                <th scope="col" className="px-4 py-3.5 font-semibold">Broker</th>
                <th scope="col" className="px-4 py-3.5 text-right font-semibold">Deal value</th>
                <th scope="col" className="px-4 py-3.5 text-right font-semibold">Commission rate</th>
                <th scope="col" className="px-4 py-3.5 text-right font-semibold">Commission amount</th>
                <th scope="col" className="px-4 py-3.5 font-semibold">Payment status</th>
                <th scope="col" className="px-4 py-3.5 font-semibold">Due date</th>
                <th scope="col" className="px-5 py-3.5 font-semibold">Received date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-body text-body-md">
              {visibleRecords.map((record) => (
                <tr key={record.id} data-status={record.status}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-content">{record.property}</p>
                    <p className="text-body-sm text-muted">{record.location}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-content">{record.broker}</p>
                    <p className="text-body-sm text-muted">{record.firm}</p>
                  </td>
                  <td className="px-4 py-3.5 text-right font-medium tabular-nums">{record.dealValue}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums">{record.commissionRate}</td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-content">
                    {record.commissionAmount}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={cx(
                        'rounded-full px-2.5 py-0.5 font-label text-label-sm font-medium',
                        STATUS_BADGE[record.status],
                      )}
                    >
                      {record.status}
                    </span>
                  </td>
                  <td
                    className={cx(
                      'px-4 py-3.5 tabular-nums',
                      record.status === 'Overdue' ? 'font-medium text-error' : 'text-muted',
                    )}
                  >
                    {record.dueDate}
                  </td>
                  <td
                    className={cx(
                      'px-5 py-3.5 tabular-nums',
                      record.receivedDate === '—' ? 'text-muted' : 'text-content',
                    )}
                  >
                    {record.receivedDate}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border px-5 py-3.5 font-body text-body-sm text-muted">
          <span>Showing 1–5 of 24 commission records</span>
          <div className="flex items-center gap-2" aria-label="Commission records pagination">
            <button
              type="button"
              disabled
              title="Demo only — the source screen does not connect pagination"
              className="cursor-not-allowed rounded border border-border bg-surface-low px-3 py-1.5 text-muted"
            >
              Previous
            </button>
            <button
              type="button"
              title="Demo only — the source screen does not connect pagination"
              className="rounded border border-border bg-surface-lowest px-3 py-1.5 text-content transition-colors duration-state-change hover:bg-surface-low"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
