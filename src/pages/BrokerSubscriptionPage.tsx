import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ADD_ON_PACKS,
  CURRENT_PLAN,
  SUBSCRIPTION_BANNER,
  UPGRADE_PLAN,
  USAGE_METERS,
} from '../data/brokerSubscription'
import type { UsageTone } from '../data/brokerSubscription'
import { cx } from '../lib/cx'

const CARD = 'rounded-lg border border-border bg-surface-lowest'
const OVERLINE = 'font-label text-label-sm uppercase tracking-wider text-muted'

const LINK_CLASSES: Record<'primary' | 'secondary', string> = {
  primary:
    'inline-flex items-center gap-2 rounded bg-brand px-4 py-2.5 font-label text-label-lg font-semibold text-on-brand transition-colors duration-state-change hover:bg-brand-hover',
  secondary:
    'inline-flex items-center justify-center rounded border border-border px-4 py-2.5 font-label text-label-lg text-content transition-colors duration-state-change hover:bg-surface-low',
}

function DemoLink({
  to,
  title,
  variant = 'primary',
  className,
  children,
}: {
  to: string
  title: string
  variant?: 'primary' | 'secondary'
  className?: string
  children: ReactNode
}) {
  return (
    <Link to={to} title={title} className={className ?? LINK_CLASSES[variant]}>
      {children}
    </Link>
  )
}

function Toast({ message }: { message: string }) {
  return (
    <div
      id="subscription-toast"
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-md bg-sidebar-inverse px-4 py-3 font-body text-body-md text-on-sidebar-inverse shadow-lg"
    >
      <span className="material-symbols-outlined text-[20px] text-brand" aria-hidden="true">
        check_circle
      </span>
      <span>{message}</span>
    </div>
  )
}

function UsageMeter({ meter }: { meter: (typeof USAGE_METERS)[number] }) {
  const tone: UsageTone = meter.tone
  const barClass = tone === 'warning' ? 'bg-warning' : 'bg-brand'
  const valueClass = tone === 'warning' ? 'text-warning' : 'text-brand'

  return (
    <div className={`${CARD} space-y-4 p-6`}>
      <div className="flex items-center justify-between gap-3">
        <span className="font-title text-title-sm text-content">{meter.label}</span>
        <span className={cx('font-mono text-mono-sm tabular-nums', valueClass)}>{meter.value}</span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container"
        role="progressbar"
        aria-label={meter.label}
        aria-valuetext={meter.value}
      >
        <div className={cx('h-full rounded-full', barClass)} style={{ width: meter.width }} />
      </div>
      <p className="text-body-sm text-muted">{meter.note}</p>
    </div>
  )
}

export function BrokerSubscriptionPage() {
  const [autoRenew, setAutoRenew] = useState<boolean>(true)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const toggleAutoRenew = () => {
    const next = !autoRenew
    setAutoRenew(next)
    setToast(`Auto-renewal ${next ? 'enabled' : 'paused'} (illustrative preview).`)
  }

  return (
    <div className="-mt-4 mx-auto flex max-w-6xl flex-col gap-8">
      <div className="flex flex-col gap-3 rounded-md border border-border bg-warning-container px-4 py-3 text-on-warning-container sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            info
          </span>
          <p className="font-body text-body-md font-medium">{SUBSCRIPTION_BANNER}</p>
        </div>
        <span className="self-start rounded-full bg-surface-lowest px-2.5 py-1 font-label text-label-sm uppercase tracking-wider text-content sm:self-center">
          Illustrative
        </span>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className={cx(OVERLINE, 'mb-1 text-brand')}>Subscription &amp; Quotas</p>
          <h1 className="font-headline text-headline-lg text-content">Broker Subscription</h1>
        </div>
        <DemoLink
          to="/seller/billing/plans"
          title="Demo only — opens the existing listing plans preview; no plan is activated"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            upgrade
          </span>
          Compare &amp; Upgrade Plan
        </DemoLink>
      </div>

      <section className={`${CARD} p-6`} aria-labelledby="current-plan-heading">
        <div className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-success-container px-2.5 py-0.5 font-label text-label-sm font-semibold text-on-success-container">
                {CURRENT_PLAN.badge}
              </span>
              <span className="font-mono text-mono-sm text-muted">{CURRENT_PLAN.id}</span>
            </div>
            <h2 id="current-plan-heading" className="font-headline text-headline-md text-content">
              {CURRENT_PLAN.title}
            </h2>
            <p className="text-body-md text-muted">{CURRENT_PLAN.description}</p>
          </div>
          <div className="shrink-0 lg:text-right">
            <p className="font-headline text-headline-lg tabular-nums text-content">
              {CURRENT_PLAN.price} <span className="font-body text-body-md font-normal text-muted">{CURRENT_PLAN.unit}</span>
            </p>
            <p className="text-body-sm text-muted">{CURRENT_PLAN.billing}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className={OVERLINE}>Next Renewal Date</p>
            <p className="mt-1 font-title text-title-md tabular-nums text-content">{CURRENT_PLAN.renewal}</p>
          </div>
          <div>
            <p className={OVERLINE}>Payment Method</p>
            <p className="mt-1 font-title text-title-md text-content">{CURRENT_PLAN.paymentMethod}</p>
          </div>
          <div>
            <p className={OVERLINE}>Registered GSTIN</p>
            <p className="mt-1 font-mono text-title-sm text-content">{CURRENT_PLAN.gstin}</p>
          </div>
          <div className="flex items-center justify-between gap-3 sm:justify-start lg:justify-end">
            <div>
              <p className={OVERLINE}>Auto-Renewal</p>
              <p
                id="subscription-auto-renew-status"
                className={cx(
                  'mt-1 font-title text-title-sm',
                  autoRenew ? 'text-success' : 'text-warning',
                )}
              >
                {autoRenew ? 'Enabled' : 'Paused'}
              </p>
            </div>
            <button
              type="button"
              id="subscription-toggle-auto-renew"
              onClick={toggleAutoRenew}
              title="Demo only — no billing preference is saved"
              className="rounded border border-border px-3 py-1.5 font-label text-label-md text-content transition-colors duration-state-change hover:bg-surface-low"
            >
              Toggle
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-3" aria-label="Subscription usage">
        {USAGE_METERS.map((meter) => (
          <UsageMeter key={meter.label} meter={meter} />
        ))}
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2" aria-label="Upgrade and add-on packs">
        <div className={`${CARD} flex flex-col justify-between gap-6 p-6`}>
          <div>
            <span className="rounded-full bg-highlight/10 px-2.5 py-0.5 font-label text-label-sm font-semibold text-highlight">
              {UPGRADE_PLAN.badge}
            </span>
            <h3 className="mt-3 font-headline text-headline-sm text-content">{UPGRADE_PLAN.title}</h3>
            <p className="mt-1 text-body-md text-muted">{UPGRADE_PLAN.description}</p>
            <p className="mt-4 font-headline text-title-lg tabular-nums text-content">
              {UPGRADE_PLAN.price} {UPGRADE_PLAN.unit}{' '}
              <span className="font-body text-body-sm font-normal text-muted">{UPGRADE_PLAN.qualifier}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <DemoLink
              to="/seller/billing/plans"
              title="Demo only — opens the listing plans preview; no plan is activated or charged"
            >
              Upgrade to Agency
            </DemoLink>
            <DemoLink
              to="/seller/billing/payments"
              variant="secondary"
              title="Demo only — opens the existing payment history preview"
            >
              View Invoices
            </DemoLink>
          </div>
        </div>

        <div className={`${CARD} flex flex-col justify-between gap-6 p-6`}>
          <div>
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-label text-label-sm font-semibold text-on-brand-soft">
              {ADD_ON_PACKS.badge}
            </span>
            <h3 className="mt-3 font-headline text-headline-sm text-content">{ADD_ON_PACKS.title}</h3>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-3 rounded border border-border bg-surface-low p-3">
                <div>
                  <p className="font-title text-title-sm text-content">{ADD_ON_PACKS.lead.title}</p>
                  <p className="text-body-sm text-muted">{ADD_ON_PACKS.lead.note}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setToast(
                      '25-Lead Pack added to preview cart (₹4,999). Demo only — no payment is connected.',
                    )
                  }
                  title="Demo only — no cart, payment, or lead unlock is connected"
                  className="rounded border border-border bg-surface-lowest px-3 py-1.5 font-label text-label-md font-semibold tabular-nums text-brand transition-colors duration-state-change hover:bg-surface-container"
                >
                  {ADD_ON_PACKS.lead.price}
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 rounded border border-border bg-surface-low p-3">
                <div>
                  <p className="font-title text-title-sm text-content">{ADD_ON_PACKS.featured.title}</p>
                  <p className="text-body-sm text-muted">{ADD_ON_PACKS.featured.note}</p>
                </div>
                <DemoLink
                  to="/seller/billing/featured"
                  title="Demo only — opens the featured boost preview; no purchase is connected"
                  className="rounded border border-border bg-surface-lowest px-3 py-1.5 font-label text-label-md font-semibold tabular-nums text-brand transition-colors duration-state-change hover:bg-surface-container"
                >
                  {ADD_ON_PACKS.featured.price}
                </DemoLink>
              </div>
            </div>
          </div>
        </div>
      </section>

      <p className="font-label text-label-sm text-muted">
        Demo only — plan details are illustrative. No subscription, payment method, invoice, or billing record is connected.
      </p>

      {toast ? <Toast message={toast} /> : null}
    </div>
  )
}
