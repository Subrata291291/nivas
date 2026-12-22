import { Link } from 'react-router-dom'
import { cx } from '../../lib/cx'

type AppBrandProps = {
  to?: string
  inverse?: boolean
  className?: string
}

export function AppBrand({ to = '/', inverse = false, className }: AppBrandProps) {
  return (
    <Link
      to={to}
      className={cx(
        'inline-flex items-center gap-2.5 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
        className,
      )}
    >
      <span
        className={cx(
          'flex h-8 w-8 items-center justify-center rounded',
          inverse ? 'bg-sidebar-inverse text-on-sidebar-inverse' : 'bg-brand text-on-brand',
        )}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          apartment
        </span>
      </span>
      <span
        className={cx(
          'font-headline text-title-lg tracking-tight',
          inverse ? 'text-on-sidebar-inverse' : 'text-content',
        )}
      >
        Nivas
      </span>
    </Link>
  )
}
