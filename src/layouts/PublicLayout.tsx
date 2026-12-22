import { Link, Outlet } from 'react-router-dom'
import { AppBrand } from '../components/domain/AppBrand'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import { FOOTER_COLUMNS, PRIMARY_NAV } from '../data/homepage'
import { cx } from '../lib/cx'

const FOOTER_SPAN_CLASS: Record<2 | 3, string> = {
  2: 'md:col-span-2',
  3: 'md:col-span-3',
}

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-page text-content">
      <header className="sticky top-0 z-30 border-b border-border bg-surface-lowest">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-6 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <AppBrand />
            <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
              {PRIMARY_NAV.map((item) => (
                <a
                  key={item.label}
                  href={item.href ?? '#'}
                  className={cx(
                    'border-b-2 pb-0.5 font-label text-label-lg transition-colors duration-state-change',
                    item.active
                      ? 'border-brand text-brand'
                      : 'border-transparent text-muted hover:text-content',
                  )}
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 rounded-full border border-border bg-surface-low px-3 py-1.5 text-muted lg:flex">
              <span className="material-symbols-outlined text-body-md text-brand" aria-hidden="true">
                public
              </span>
              <span className="font-label text-label-md">India · INR (₹)</span>
            </div>

            <ThemeToggle />

            <Link
              to="/auth/login"
              className="hidden rounded px-3 py-2 font-label text-label-lg text-content transition-colors duration-state-change hover:bg-surface-low sm:inline-flex"
            >
              Sign in
            </Link>

            <Link
              to="/seller/properties/new"
              aria-label="List property"
              className="inline-flex items-center justify-center gap-2 rounded bg-brand px-3 py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change ease-state-change hover:bg-brand-hover hover:text-on-nav-active sm:px-4"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add_home
              </span>
              <span className="hidden sm:inline">List property</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface-lowest py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 border-b border-border pb-10 md:grid-cols-12">
            <div className="flex flex-col gap-3 md:col-span-4">
              <AppBrand className="[&>span:first-child]:h-7 [&>span:first-child]:w-7" />
              <p className="max-w-xs text-body-sm text-muted">
                A verified property discovery and lead-generation marketplace launching across
                India, built for global expansion.
              </p>
            </div>

            {FOOTER_COLUMNS.map((column) => (
              <div
                key={column.title}
                className={cx('flex flex-col gap-2.5', FOOTER_SPAN_CLASS[column.span])}
              >
                <h3 className="font-title text-title-sm text-content">{column.title}</h3>
                {column.links.map((link) =>
                  link.to ? (
                    <Link
                      key={link.label}
                      to={link.to}
                      className="text-body-sm text-muted transition-colors duration-state-change hover:text-content"
                    >
                      {link.label}
                    </Link>
                  ) : (
                    <a
                      key={link.label}
                      href={link.href ?? '#'}
                      className="text-body-sm text-muted transition-colors duration-state-change hover:text-content"
                    >
                      {link.label}
                    </a>
                  ),
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-6 text-body-sm text-muted">
            <span>© 2026 Nivas Marketplace Pvt. Ltd. All rights reserved.</span>
            <span>Privacy-first real estate discovery · India</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
