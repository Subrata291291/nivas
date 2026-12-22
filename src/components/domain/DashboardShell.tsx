import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { ThemeToggle } from '../ui/ThemeToggle'
import { AppBrand } from './AppBrand'
import { cx } from '../../lib/cx'

export type NavItem = {
  label: string
  to: string
  icon: string
  end?: boolean
}

type DashboardShellProps = {
  title: string
  subtitle?: string
  nav: readonly NavItem[]
  children: ReactNode
  inverse?: boolean
}

function navClass(active: boolean, inverse: boolean): string {
  return cx(
    'flex items-center gap-2 rounded px-3 py-2 font-label text-label-lg transition-colors duration-state-change',
    inverse
      ? active
        ? 'bg-sidebar-inverse text-on-sidebar-inverse'
        : 'text-on-sidebar-inverse/80 hover:bg-on-sidebar-inverse/10'
      : active
        ? 'bg-nav-active text-on-nav-active'
        : 'text-muted hover:bg-surface-low hover:text-content',
  )
}

export function DashboardShell({
  title,
  subtitle,
  nav,
  children,
  inverse = false,
}: DashboardShellProps) {
  return (
    <div className="flex min-h-screen bg-page text-content">
      <aside
        className={cx(
          'hidden w-64 shrink-0 flex-col justify-between border-r border-border p-4 lg:flex',
          inverse ? 'bg-sidebar-inverse text-on-sidebar-inverse' : 'bg-sidebar text-on-sidebar',
        )}
      >
        <div className="flex flex-col gap-6">
          <AppBrand inverse={inverse} />
          <nav aria-label={`${title} navigation`} className="flex flex-col gap-1">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => navClass(isActive, inverse)}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
        <p className="font-label text-label-sm text-muted">Nivas · frontend foundation</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-border bg-surface px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="lg:hidden">
              <AppBrand inverse={inverse} />
            </div>
            <div className="min-w-0">
              <p className="truncate font-headline text-title-lg text-content">{title}</p>
              {subtitle ? (
                <p className="truncate font-label text-label-sm text-muted">{subtitle}</p>
              ) : null}
            </div>
          </div>
          <ThemeToggle />
        </header>

        <nav
          aria-label={`${title} quick navigation`}
          className="flex gap-2 overflow-x-auto border-b border-border px-4 py-2 lg:hidden"
        >
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cx(navClass(isActive, inverse), 'shrink-0')}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}
