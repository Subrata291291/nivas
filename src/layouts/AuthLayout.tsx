import { Link, Outlet, useLocation } from 'react-router-dom'
import { AppBrand } from '../components/domain/AppBrand'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import { cx } from '../lib/cx'

export function AuthLayout() {
  const pathname = useLocation().pathname
  const accountTypeSelection = pathname === '/auth/account-type'
  const register = pathname === '/auth/register'
  const login = pathname === '/auth/login'
  const forgot = pathname === '/auth/forgot-password'
  const reset = pathname === '/auth/reset-password'
  const verify = pathname === '/auth/verify-email'

  return (
    <div
      className={cx(
        'flex flex-col bg-page text-content',
        register
          ? 'auth-register-layout min-h-[1024px] justify-between px-4 py-6 sm:px-6'
          : forgot
            ? 'auth-forgot-layout min-h-[1024px] justify-between px-4 py-6 sm:px-6'
            : reset
              ? 'auth-reset-layout min-h-[1024px] justify-between px-4 py-6 sm:px-6'
              : verify
                ? 'auth-verify-layout min-h-[1024px] justify-between px-4 py-6 sm:px-6'
                : login
                  ? 'auth-login-layout min-h-[1024px] justify-between px-4 py-6 sm:px-6'
                  : accountTypeSelection
                    ? 'auth-selection-layout min-h-[1024px] justify-between px-4 py-6 sm:px-6'
                    : 'min-h-screen',
      )}
    >
      <header
        className={cx(
          'flex items-center justify-between gap-4',
          register || login || forgot || reset || verify || accountTypeSelection
            ? 'mx-auto w-full max-w-5xl'
            : 'border-b border-border bg-surface px-4 py-4 sm:px-6 lg:px-8',
        )}
      >
        <AppBrand />
        {register ? (
          <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
            <Link
              to="/auth/login"
              className="text-right text-label-lg font-label text-brand hover:underline"
            >
              Sign in instead
            </Link>
            <ThemeToggle className="hidden sm:block" />
          </div>
        ) : login ? (
          <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-label-lg font-label text-muted hover:text-content"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_back
              </span>
              <span>Back to marketplace</span>
            </Link>
            <ThemeToggle className="hidden sm:block" />
          </div>
        ) : forgot || reset ? (
          <ThemeToggle className="hidden sm:block" />
        ) : accountTypeSelection ? (
          <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
            <Link
              to="/auth/login"
              className="text-right text-label-lg font-label text-brand hover:underline"
            >
              Already have an account? Sign in
            </Link>
            <ThemeToggle className="hidden sm:block" />
          </div>
        ) : verify ? null : (
          <ThemeToggle />
        )}
      </header>

      <main
        className={cx(
          accountTypeSelection
            ? 'flex mx-auto my-8 w-full max-w-3xl flex-col gap-6'
            : register
              ? 'mx-auto my-8 w-full max-w-lg'
              : forgot
                ? 'mx-auto my-8 w-full max-w-md'
                : reset
                  ? 'mx-auto my-8 w-full max-w-md'
                  : verify
                    ? 'mx-auto my-8 w-full max-w-md'
                    : login
                      ? 'mx-auto my-8 w-full max-w-md'
                      : 'flex flex-1 items-start justify-center px-4 py-10 sm:px-6 lg:py-16',
        )}
      >
        <div
          className={cx(
            'w-full',
            !accountTypeSelection && !register && !login && !forgot && !reset && !verify && 'max-w-md',
          )}
        >
          <Outlet />
        </div>
      </main>

      {register || login || forgot || reset || verify || accountTypeSelection ? (
        <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 text-body-sm text-muted">
          <span>© 2026 Nivas Marketplace Pvt. Ltd.</span>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-content">
              Terms
            </Link>
            <Link to="/" className="hover:text-content">
              Privacy Policy
            </Link>
          </div>
        </footer>
      ) : (
        <footer className="flex flex-wrap items-center justify-center gap-4 border-t border-border px-4 py-5 font-label text-label-sm text-muted">
          <span>Terms</span>
          <span>Privacy Policy</span>
          <Link to="/" className="hover:text-content">
            Back to marketplace
          </Link>
        </footer>
      )}
    </div>
  )
}
