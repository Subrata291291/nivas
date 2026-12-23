import { useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { ThemeToggle } from '../ui/ThemeToggle'
import { AppBrand } from './AppBrand'
import { cx } from '../../lib/cx'
import { useAuth } from '../../app/providers/auth/AuthContext'
import { ApiError } from '../../api/types'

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
  const { status, logout, profile } = useAuth()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    setLogoutError(null)
    setLoggingOut(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setLogoutError(err.message)
      } else {
        setLogoutError('Logout failed. Please try again.')
      }
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="flex h-screen overflow-hidden bg-page text-content">
      <aside
        className={cx(
          'hidden w-64 shrink-0 flex-col justify-between overflow-y-auto border-r border-border p-4 lg:sticky lg:top-0 lg:flex lg:h-screen',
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

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-4 py-3 sm:px-6">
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
          <div className="flex items-center gap-3">
            {status === 'authenticated' ? (
              <div className="hidden flex-col items-end sm:flex">
                <span className="max-w-[220px] truncate font-label text-label-sm text-muted">
                  {(profile?.email as string | undefined) ?? 'Signed in'}
                </span>
              </div>
            ) : null}
            {status === 'authenticated' ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="rounded border border-border bg-surface-lowest px-3 py-2 font-label text-label-md text-content transition-colors duration-state-change hover:bg-surface-low disabled:opacity-60"
              >
                {loggingOut ? 'Signing out…' : 'Sign out'}
              </button>
            ) : null}
            <ThemeToggle />
          </div>
        </header>
        {logoutError ? (
          <div className="border-b border-border bg-surface-lowest px-4 py-2 text-body-sm text-error sm:px-6 lg:px-8" role="status">
            {logoutError}
          </div>
        ) : null}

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

        <main className="flex-1 overflow-y-auto px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}
