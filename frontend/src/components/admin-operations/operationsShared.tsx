import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

export const OPERATIONS_CARD = 'rounded border border-border bg-surface-lowest'
export const OPERATIONS_CARD_HEADER =
  'flex items-center justify-between gap-3 border-b border-border bg-surface-low px-4 py-3'

export type BadgeTone = 'success' | 'warning' | 'info' | 'neutral'

const BADGE_TONES: Record<BadgeTone, string> = {
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  info: 'bg-brand-soft text-on-brand-soft',
  neutral: 'bg-surface-container text-muted',
}

export function StatusBadge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: BadgeTone
}) {
  return (
    <span
      className={cx(
        'shrink-0 rounded-full px-2 py-0.5 font-label text-label-md',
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
      {children ?? 'Demo snapshot — controls are preview-only; no records are changed.'}
    </p>
  )
}

type OperationsTableProps = {
  headers: readonly string[]
  rows: ReadonlyArray<ReadonlyArray<ReactNode>>
  minWidth?: number
  rightAlignedColumns?: readonly number[]
}

export function OperationsTable({
  headers,
  rows,
  minWidth,
  rightAlignedColumns = [],
}: OperationsTableProps) {
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full border-collapse text-left text-body-sm"
        style={minWidth ? { minWidth } : undefined}
      >
        <thead>
          <tr className="border-b border-border bg-surface-low font-label text-label-md text-muted">
            {headers.map((header, index) => (
              <th
                key={header}
                scope="col"
                className={cx('px-4 py-2.5', rightAlignedColumns.includes(index) && 'text-right')}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={cx(
                    'px-4 py-3 align-top',
                    rightAlignedColumns.includes(cellIndex) && 'text-right',
                  )}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function OperationsActionButton({
  children,
  variant = 'primary',
}: {
  children: ReactNode
  variant?: 'primary' | 'danger' | 'text'
}) {
  return (
    <button
      type="button"
      title="Demo only — no record is changed"
      className={cx(
        'font-label text-label-md transition-colors duration-state-change',
        variant === 'primary' && 'rounded bg-brand px-2.5 py-1 text-on-brand hover:bg-brand-hover',
        variant === 'danger' && 'rounded border border-error px-3 py-1 text-error',
        variant === 'text' && 'text-brand hover:underline',
      )}
    >
      {children}
    </button>
  )
}

export function OperationsJumpButton({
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
      className="font-label text-label-md text-brand hover:underline"
    >
      {children}
    </button>
  )
}
