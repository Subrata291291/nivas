import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from '../../lib/cx'

type CardProps = HTMLAttributes<HTMLDivElement> & {
  elevated?: boolean
  interactive?: boolean
  children?: ReactNode
}

export function Card({
  elevated = false,
  interactive = false,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={cx(
        'rounded-md border border-border bg-card',
        elevated && 'shadow-ambient',
        interactive && 'transition-shadow duration-state-change hover:shadow-ambient-hover',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
