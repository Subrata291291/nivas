import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { ApiError, type ApiMessageResponse, type BrokerListing, type BrokerListingsResponse, type ChangePasswordPayload } from '../../api/types'
import { useAuth } from '../../app/providers/auth/AuthContext'
import type { SellerModuleId } from '../../data/sellerBrokerDashboard'
import { Panel, SELLER_CARD, SELLER_TABLE_HEAD, StatusBadge } from './sellerDashboardShared'

const INPUT_CLASS =
  'rounded border border-border bg-surface-lowest px-3.5 py-2 text-body-md text-content'

function formatDate(value?: string | null): string {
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

function UnavailableState({ title, description }: { title: string; description: string }) {
  return (
    <div className={`${SELLER_CARD} p-6`}>
      <p className="font-title text-title-sm text-content">{title}</p>
      <p className="mt-1 text-body-sm text-muted">{description}</p>
    </div>
  )
}

function PropertiesPanel({ active }: { active: boolean }) {
  const [listings, setListings] = useState<BrokerListing[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadedOnce, setLoadedOnce] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!active && !loadedOnce && reloadKey === 0) return
    if (loadedOnce && reloadKey === 0 && !active) return
    // fetch when active for first time or manual refresh
    if (!active && reloadKey === 0) return
    const controller = new AbortController()
    let mounted = true
    setLoading(true)
    setError(null)
    api.get<BrokerListingsResponse>('/broker/listings?page=1&per_page=20', { signal: controller.signal })
      .then((res) => {
        if (!mounted) return
        setListings(res?.data?.listings ?? [])
        setLoadedOnce(true)
      })
      .catch((err: unknown) => {
        if (!mounted) return
        if (err instanceof ApiError && err.code === 'nivas_request_aborted') return
        setError(err instanceof ApiError ? err.message : 'Could not load listings.')
      })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false; controller.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, reloadKey])

  // initial load when tab becomes active first time
  useEffect(() => {
    if (active && !loadedOnce && !loading && reloadKey === 0) {
      setReloadKey((k) => k + 1)
    }
  }, [active, loadedOnce, loading, reloadKey])

  const counts = (() => {
    const items = listings ?? []
    const activeCount = items.filter((l) => l.moderation_status === 'approved' && l.publication_status === 'published').length
    const pending = items.filter((l) => l.moderation_status === 'pending').length
    const rejected = items.filter((l) => l.moderation_status === 'rejected').length
    return { total: items.length, activeCount, pending, rejected }
  })()

  return (
    <Panel
      id="properties"
      title="My properties"
      description={listings ? `${counts.activeCount} active · ${counts.pending} pending · ${counts.rejected} rejected (loaded page)` : 'Your listings from the server.'}
      note="Showing real listings from your account. Actions beyond viewing are not connected yet."
    >
      <div className="mb-4 flex items-center justify-end">
        <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="font-label text-label-md text-brand hover:underline">
          Refresh
        </button>
      </div>
      {loading && !listings ? (
        <div className={`${SELLER_CARD} p-6`} role="status"><p className="text-body-md text-muted">Loading listings…</p></div>
      ) : null}
      {error ? (
        <div className={`${SELLER_CARD} border-error/30 p-6`} role="alert">
          <p className="font-title text-title-sm text-error">Could not load listings</p>
          <p className="mt-1 text-body-sm text-muted">{error}</p>
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="mt-3 rounded bg-brand px-4 py-2 font-label text-label-md text-on-brand">Try again</button>
        </div>
      ) : null}
      {!loading && !error && listings && listings.length === 0 ? (
        <UnavailableState title="No listings yet" description="You don't have any listings yet. Listings you create will appear here." />
      ) : null}
      {listings && listings.length > 0 ? (
        <div className={`${SELLER_CARD} overflow-x-auto`}>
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
              {listings.map((property) => (
                <tr key={property.id}>
                  <td className="px-5 py-4">
                    <p className="font-title text-title-sm text-content">{property.title}</p>
                    <p className="text-body-sm text-muted">ID #{property.id}{property.property_type ? ` · ${property.property_type}` : ''}</p>
                  </td>
                  <td className="px-5 py-4 text-body-sm text-muted">{[property.area_locality, property.city].filter(Boolean).join(', ') || '—'}</td>
                  <td className="px-5 py-4"><StatusBadge tone={statusTone(property.moderation_status, property.publication_status)}>{statusLabel(property.moderation_status, property.publication_status)}</StatusBadge></td>
                  <td className="px-5 py-4 text-body-sm tabular-nums text-muted">{formatDate(property.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Panel>
  )
}

function LeadsPanel() {
  return (
    <Panel id="leads" title="Buyer leads &amp; contact requests" description="Real lead data is not connected yet." note="No fake lead records are shown.">
      <UnavailableState title="Not connected yet" description="Buyer leads, visit requests, and contact details will appear here when the leads API is available. No demo data is shown." />
    </Panel>
  )
}

function PlansPanel() {
  return (
    <Panel id="plans" title="Subscription &amp; featured listing plans" description="Subscription and featured-listing data is not connected yet." note="No fake plan, price, or billing status is shown.">
      <UnavailableState title="Not connected yet" description="Your subscription and featured-listing plans will appear here when the billing API is available. No demo prices or statuses are shown." />
    </Panel>
  )
}

function PaymentsPanel() {
  return (
    <Panel id="payments" title="Payment history" description="Payment history is not connected yet." note="No fake invoices are shown.">
      <UnavailableState title="Not connected yet" description="Real payment and invoice records will appear here when the payments API is available. No demo invoices are shown." />
    </Panel>
  )
}

function VerificationPanel() {
  const { profile, nonce, clearLocalSession } = useAuth()
  const navigate = useNavigate()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwStatus, setPwStatus] = useState<string | null>(null)
  const [pwSubmitting, setPwSubmitting] = useState(false)

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPwError(null)
    setPwStatus(null)
    if (!currentPassword.trim()) { setPwError('Enter your current password.'); return }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPwError('Use at least 8 characters with a letter and a number.'); return
    }
    if (newPassword !== confirmPassword) { setPwError('Passwords do not match.'); return }
    if (!nonce) { setPwError('Your session needs to be refreshed. Please sign in again.'); return }
    if (pwSubmitting) return
    setPwSubmitting(true)
    try {
      const payload: ChangePasswordPayload = {
        current_password: currentPassword,
        new_password: newPassword,
        new_password_confirmation: confirmPassword,
      }
      const res = await api.post<ApiMessageResponse>('/broker/password/change', payload, { nonce })
      setPwStatus(res?.message || 'Password changed. Please sign in again.')
      clearLocalSession(null)
      navigate('/login', { replace: true, state: { message: 'Password changed. Please sign in again.' } })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'nivas_invalid_current_password') setPwError('Current password is invalid.')
        else if (err.code === 'nivas_invalid_password' || err.code === 'nivas_weak_password') setPwError(err.message || 'Password does not meet requirements.')
        else if (err.code === 'nivas_rate_limited' || err.status === 429) setPwError('Too many requests. Please try again later.')
        else if (err.status === 401 || err.status === 403) { clearLocalSession(null); navigate('/login', { replace: true }); return }
        else if (err.isNetworkError) setPwError('Network error. Please check your connection and try again.')
        else setPwError(err.message || 'Could not change password.')
      } else {
        setPwError('Could not change password.')
      }
    } finally {
      setPwSubmitting(false)
    }
  }

  const p = profile as Record<string, unknown> | null
  const agency = (typeof p?.agency_name === 'string' && p.agency_name) || '—'
  const email = (typeof p?.email === 'string' && p.email) || '—'
  const phone = (typeof p?.phone === 'string' && p.phone) || '—'
  const address = (typeof p?.office_address === 'string' && p.office_address) || '—'
  const verification = (typeof p?.verification_status === 'string' && p.verification_status) || '—'
  const account = (typeof p?.account_status === 'string' && p.account_status) || '—'

  return (
    <Panel
      id="verification"
      title="Broker profile &amp; verification"
      description="Real account/profile information from your authenticated session."
      note="Sensitive profile changes are managed through approved account flows."
    >
      <div className={`${SELLER_CARD} flex max-w-2xl flex-col gap-4 p-6`}>
        <dl className="grid grid-cols-1 gap-4 text-body-sm sm:grid-cols-2">
          <div><dt className="font-label text-label-md text-muted">Agency name</dt><dd className="mt-1 text-content">{agency}</dd></div>
          <div><dt className="font-label text-label-md text-muted">Email</dt><dd className="mt-1 text-content">{email}</dd></div>
          <div><dt className="font-label text-label-md text-muted">Phone</dt><dd className="mt-1 text-content">{phone}</dd></div>
          <div><dt className="font-label text-label-md text-muted">Account status</dt><dd className="mt-1 text-content">{account}</dd></div>
          <div className="sm:col-span-2"><dt className="font-label text-label-md text-muted">Office address</dt><dd className="mt-1 text-content">{address}</dd></div>
          <div><dt className="font-label text-label-md text-muted">Verification status</dt><dd className="mt-1 text-content">{verification}</dd></div>
        </dl>
      </div>

      <div className={`${SELLER_CARD} mt-6 flex max-w-2xl flex-col gap-4 p-6`}>
        <div>
          <p className="font-title text-title-md text-content">Change password</p>
          <p className="mt-1 text-body-sm text-muted">For security, you will need to sign in again after changing your password.</p>
        </div>
        <form noValidate className="flex flex-col gap-4" onSubmit={handlePasswordChange}>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Current password</span>
            <input id="seller-current-password" type="password" autoComplete="current-password" value={currentPassword}
              onChange={(e)=>{ setCurrentPassword(e.target.value); setPwError(null); setPwStatus(null); }} className={INPUT_CLASS} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">New password</span>
            <input id="seller-new-password" type="password" autoComplete="new-password" value={newPassword}
              onChange={(e)=>{ setNewPassword(e.target.value); setPwError(null); setPwStatus(null); }} className={INPUT_CLASS} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Confirm new password</span>
            <input id="seller-confirm-password" type="password" autoComplete="new-password" value={confirmPassword}
              onChange={(e)=>{ setConfirmPassword(e.target.value); setPwError(null); setPwStatus(null); }} className={INPUT_CLASS} />
          </label>
          {pwError ? <p role="status" className="text-body-sm text-error">{pwError}</p> : null}
          {pwStatus ? <p role="status" className="text-body-sm text-success">{pwStatus}</p> : null}
          <div>
            <button type="submit" disabled={pwSubmitting} className="rounded bg-brand px-5 py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover disabled:opacity-60">
              {pwSubmitting ? 'Changing password…' : 'Change password'}
            </button>
          </div>
        </form>
      </div>
    </Panel>
  )
}

export function SellerBrokerPanels({
  active,
}: {
  active: SellerModuleId
  onJump: (id: SellerModuleId) => void
}) {
  // Keep mounted but only fetch/render active-specific data where appropriate.
  const showProperties = active === 'properties'
  return (
    <div className="flex flex-col gap-6">
      <div className={showProperties ? '' : 'hidden'} aria-hidden={!showProperties}>
        <PropertiesPanel active={showProperties} />
      </div>
      <div className={active === 'leads' ? '' : 'hidden'} aria-hidden={active !== 'leads'}><LeadsPanel /></div>
      <div className={active === 'plans' ? '' : 'hidden'} aria-hidden={active !== 'plans'}><PlansPanel /></div>
      <div className={active === 'payments' ? '' : 'hidden'} aria-hidden={active !== 'payments'}><PaymentsPanel /></div>
      <div className={active === 'verification' ? '' : 'hidden'} aria-hidden={active !== 'verification'}><VerificationPanel /></div>
    </div>
  )
}
