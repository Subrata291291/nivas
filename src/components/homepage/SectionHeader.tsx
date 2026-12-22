import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

type SectionHeaderProps = {
  title: string
  description: string
  action?: ReactNode
  note?: ReactNode
  className?: string
}

export function SectionHeader({
  title,
  description,
  action,
  note,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cx('mb-8 flex flex-wrap items-end justify-between gap-4', className)}
    >
      <div>
        <h2 className="font-headline text-headline-lg-mobile text-content lg:text-headline-lg">
          {title}
        </h2>
        <p className="mt-1 text-body-md text-muted">{description}</p>
      </div>
      {action}
      {note ? <span className="font-label text-label-md text-muted">{note}</span> : null}
    </div>
  )
}
