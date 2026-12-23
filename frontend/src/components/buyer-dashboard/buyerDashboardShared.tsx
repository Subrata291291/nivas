import type { ReactNode } from 'react'
import type { BuyerBadgeTone } from '../../data/buyerDashboard'
import { cx } from '../../lib/cx'

export const BUYER_CARD = 'rounded-md border border-border bg-surface-lowest'
export const BUYER_CARD_HEADER =
  'flex items-center justify-between gap-3 border-b border-border bg-surface-low px-5 py-4'

const BADGE_TONES: Record<BuyerBadgeTone, string> = {
  success: 'bg-success-container text-on-success-container',
  info: 'bg-brand-soft text-on-brand-soft',
  warning: 'bg-warning-container text-on-warning-container',
  neutral: 'bg-surface-container text-muted',
}

export function StatusBadge({
  children,
  tone = 'neutral',
  compact = false,
}: {
  children: ReactNode
  tone?: BuyerBadgeTone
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
      {children ?? 'Demo snapshot — no saved properties, enquiries, or account details are connected to a backend.'}
    </p>
  )
}

export function NoOpButton({
  children,
  variant = 'secondary',
}: {
  children: ReactNode
  variant?: 'secondary' | 'danger' | 'text'
}) {
  return (
    <button
      type="button"
      title="Demo only — no record is changed"
      className={cx(
        'font-label text-label-md transition-colors duration-state-change',
        variant === 'secondary' &&
          'rounded border border-border px-3.5 py-1.5 text-content hover:bg-surface-low',
        variant === 'danger' && 'text-error hover:underline',
        variant === 'text' && 'text-brand hover:underline',
      )}
    >
      {children}
    </button>
  )
}
