import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../api/client'
import { ApiError } from '../../api/types'
import type { BrokerDashboardOverview, BrokerDashboardOverviewResponse } from '../../api/types'
import type { SellerModuleId } from '../../data/sellerBrokerDashboard'
import { cx } from '../../lib/cx'
import { SELLER_CARD, SELLER_TABLE_HEAD, StatusBadge } from './sellerDashboardShared'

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

function formatDate(value: string | null): string {
  if (!value) return '—'
  const d = new Date(value.replace(' ', 'T') + 'Z')
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function statusTone(moderation: string, publication: string): 'success' | 'warning' | 'error' | 'neutral' | 'info' {
  if (moderation === 'approved' && publication === 'published') return 'success'
  if (moderation === 'pending') return 'warning'
  if (moderation === 'rejected') return 'error'
  if (publication === 'withdrawn') return 'neutral'
  return 'info'
}

function statusLabel(moderation: string, publication: string): string {
  if (moderation === 'approved' && publication === 'published') return 'Approved / Published'
  if (moderation === 'approved' && publication === 'withdrawn') return 'Withdrawn'
  if (moderation === 'approved' && publication === 'unpublished') return 'Approved / Unpublished'
  if (moderation === 'pending') return 'Pending review'
  if (moderation === 'rejected') return 'Rejected'
  return `${moderation || 'Unknown'} / ${publication || 'unknown'}`
}

function unavailableText(value: unknown): string {
  return value === null || value === undefined ? 'Not connected yet' : String(value)
}

type OverviewState = {
  data: BrokerDashboardOverview | null
  loading: boolean
  error: string | null
}

export function SellerBrokerOverview({
  onJump,
}: {
  onJump: (id: SellerModuleId) => void
}) {
  const [state, setState] = useState<OverviewState>({ data: null, loading: true, error: null })
  const [reloadKey, setReloadKey] = useState(0)

  const load = useCallback(() => {
    setState({ data: null, loading: true, error: null })
    setReloadKey((k) => k + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    api
      .get<BrokerDashboardOverviewResponse>('/broker/dashboard/overview', { signal: controller.signal })
      .then((res) => {
        if (!active) return
        if (!res?.data) {
          setState({ data: null, loading: false, error: 'Overview data was missing from the server response.' })
          return
        }
        setState({ data: res.data, loading: false, error: null })
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof ApiError && err.code === 'nivas_request_aborted') return
        const message = err instanceof ApiError ? (err.message || 'Could not load overview.') : 'Could not load overview.'
        setState({ data: null, loading: false, error: message })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [reloadKey])

  const { data, loading, error } = state
  const counts = data?.listings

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
        <button
          type="button"
          onClick={load}
          className="font-label text-label-md text-brand hover:underline"
          aria-label="Refresh overview"
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <div className={`${SELLER_CARD} p-6`} role="status" aria-live="polite">
          <p className="font-title text-title-sm text-content">Loading overview…</p>
          <p className="mt-1 text-body-sm text-muted">Fetching your real listing summary.</p>
        </div>
      ) : null}

      {!loading && error ? (
        <div className={`${SELLER_CARD} border-error/30 p-6`} role="alert">
          <p className="font-title text-title-sm text-error">Could not load overview</p>
          <p className="mt-1 text-body-sm text-muted">{error}</p>
          <button
            type="button"
            onClick={load}
            className="mt-4 inline-flex items-center gap-2 rounded bg-brand px-4 py-2.5 font-label text-label-lg text-on-brand hover:bg-brand-hover"
          >
            Try again
          </button>
        </div>
      ) : null}

      {!loading && !error && data ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className={`${SELLER_CARD} flex flex-col gap-1 p-5`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-label text-label-md text-muted">Active listings</span>
                <StatusBadge tone="success" compact>Live</StatusBadge>
              </div>
              <span className="font-headline tabular-nums text-display-md-mobile text-content">{counts?.active ?? 0}</span>
              <span className="text-body-sm text-muted">Published and not expired</span>
            </div>

            <div className={`${SELLER_CARD} flex flex-col gap-1 p-5`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-label text-label-md text-muted">Pending &amp; rejected</span>
                {(counts?.pending ?? 0) > 0 || (counts?.rejected ?? 0) > 0 ? (
                  <StatusBadge tone="warning" compact>Action needed</StatusBadge>
                ) : (
                  <StatusBadge tone="neutral" compact>None</StatusBadge>
                )}
              </div>
              <span className="mt-1 font-headline tabular-nums text-headline-sm text-content">
                {counts?.pending ?? 0} Pending · {counts?.rejected ?? 0} Rejected
              </span>
              <span className="text-body-sm text-muted">Based on your listing moderation status</span>
            </div>

            <div className={`${SELLER_CARD} flex flex-col gap-1 p-5`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-label text-label-md text-muted">Total listings</span>
                <StatusBadge tone="neutral" compact>All</StatusBadge>
              </div>
              <span className="font-headline tabular-nums text-display-md-mobile text-content">{counts?.total ?? 0}</span>
              <span className="text-body-sm text-muted">All listings owned by your account</span>
            </div>

            <div className={`${SELLER_CARD} flex flex-col gap-1 p-5`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-label text-label-md text-muted">Subscription status</span>
                <StatusBadge tone="neutral" compact>Not available</StatusBadge>
              </div>
              <span className="mt-1 font-headline tabular-nums text-headline-sm text-content">—</span>
              <span className="text-body-sm text-muted">{unavailableText(data.subscription)}</span>
            </div>

            <div className={`${SELLER_CARD} flex flex-col gap-1 p-5`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-label text-label-md text-muted">Qualified buyer leads</span>
                <StatusBadge tone="neutral" compact>Not available</StatusBadge>
              </div>
              <span className="font-headline tabular-nums text-display-md-mobile text-content">—</span>
              <span className="text-body-sm text-muted">
                {data.qualified_leads === null && data.site_visits === null
                  ? 'Leads/visits not connected yet'
                  : `Leads: ${unavailableText(data.qualified_leads)} · Visits: ${unavailableText(data.site_visits)}`}
              </span>
            </div>

            <div className={`${SELLER_CARD} flex flex-col gap-1 p-5`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-label text-label-md text-muted">Listing views (30d)</span>
                <StatusBadge tone="neutral" compact>Not available</StatusBadge>
              </div>
              <span className="font-headline tabular-nums text-display-md-mobile text-content">—</span>
              <span className="text-body-sm text-muted">
                {data.views === null && data.inquiries === null && data.conversion_rate === null
                  ? 'Views/inquiries/analytics not connected yet'
                  : `Views: ${unavailableText(data.views)} · Inquiries: ${unavailableText(data.inquiries)} · Conversion: ${unavailableText(data.conversion_rate)}`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className={`${SELLER_CARD} overflow-hidden lg:col-span-7`}>
              <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                <h2 className="font-title text-title-md text-content">Top listing performance</h2>
                <JumpButton onClick={() => onJump('properties')}>Manage all</JumpButton>
              </div>
              {data.top_listings.length === 0 ? (
                <div className="px-5 py-8">
                  <p className="font-title text-title-sm text-content">No listings yet</p>
                  <p className="mt-1 text-body-sm text-muted">Your listing activity will appear here once you have listings.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className={SELLER_TABLE_HEAD}>
                        <th className="px-5 py-3">Property</th>
                        <th className="px-5 py-3">Location</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-body-md">
                      {data.top_listings.map((item) => (
                        <tr key={item.id}>
                          <td className="px-5 py-3.5">
                            <p className="font-title text-title-sm text-content">{item.title}</p>
                            <p className="text-body-sm text-muted">ID #{item.id}</p>
                          </td>
                          <td className="px-5 py-3.5 text-body-sm text-muted">
                            {[item.area_locality, item.city].filter(Boolean).join(', ') || '—'}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge tone={statusTone(item.moderation_status, item.publication_status)}>
                              {statusLabel(item.moderation_status, item.publication_status)}
                            </StatusBadge>
                          </td>
                          <td className="px-5 py-3.5 text-body-sm text-muted tabular-nums">{formatDate(item.updated_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className={`${SELLER_CARD} flex flex-col gap-4 p-5 lg:col-span-5`}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-title text-title-md text-content">Latest qualified leads</h2>
                <JumpButton onClick={() => onJump('leads')}>View all</JumpButton>
              </div>
              <div className="rounded border border-border bg-surface-low p-4">
                <p className="font-title text-title-sm text-content">Not connected yet</p>
                <p className="mt-1 text-body-sm text-muted">
                  Lead and visit data is not available yet. This section will show real buyer leads when the leads API is connected.
                </p>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </section>
  )
}
