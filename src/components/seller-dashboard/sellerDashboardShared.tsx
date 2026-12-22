import type { ReactNode } from 'react'
import type { SellerBadgeTone, SellerModuleId } from '../../data/sellerBrokerDashboard'
import { cx } from '../../lib/cx'

export const SELLER_CARD = 'rounded-md border border-border bg-surface-lowest'
export const SELLER_TABLE_HEAD =
  'border-b border-border bg-surface-low font-label text-label-md text-muted'

const BADGE_TONES: Record<SellerBadgeTone, string> = {
  success: 'bg-success-container text-on-success-container',
  info: 'bg-brand-soft text-on-brand-soft',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container text-muted',
}

export function StatusBadge({
  children,
  tone = 'neutral',
  compact = false,
}: {
  children: ReactNode
  tone?: SellerBadgeTone
  compact?: boolean
}) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 rounded-full font-label text-label-md',
        compact ? 'px-2 py-0.5' : 'px-2.5 py-1',
        BADGE_TONES[tone],
      )}
    >
      {children}
    </span>
  )
}

export function DemoNote({ children }: { children?: ReactNode }) {
  return (
    <p className="font-label text-label-sm text-muted">
      {children ??
        'Demo snapshot — listings, leads, invoices, and account details are not connected to a backend.'}
    </p>
  )
}

export function NoOpButton({
  children,
  variant = 'secondary',
  id,
}: {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'danger' | 'text' | 'disabled'
  id?: string
}) {
  const title =
    variant === 'disabled'
      ? 'Current demo plan — no billing action is connected'
      : 'Demo only — no record is changed'

  return (
    <button
      type="button"
      id={id}
      disabled={variant === 'disabled'}
      title={title}
      className={cx(
        'font-label text-label-md transition-colors duration-state-change',
        variant === 'primary' &&
          'rounded bg-brand px-5 py-2.5 text-label-lg text-on-brand hover:bg-brand-hover',
        variant === 'secondary' &&
          'rounded border border-border px-4 py-2 text-content hover:bg-surface-low',
        variant === 'danger' && 'text-error hover:underline',
        variant === 'text' && 'text-brand hover:underline',
        variant === 'disabled' &&
          'cursor-not-allowed rounded bg-surface-container px-4 py-2 text-label-lg text-muted',
      )}
    >
      {children}
    </button>
  )
}

export function Panel({
  id,
  title,
  description,
  action,
  note,
  children,
}: {
  id: SellerModuleId
  title: string
  description: string
  action?: ReactNode
  note?: string
  children: ReactNode
}) {
  return (
    <section
      id={`seller-panel-${id}`}
      role="tabpanel"
      aria-labelledby={`seller-tab-${id}`}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-md text-content">{title}</h1>
          <p className="mt-0.5 text-body-md text-muted">{description}</p>
        </div>
        {action}
      </div>
      {children}
      {note ? <DemoNote>{note}</DemoNote> : null}
    </section>
  )
}
