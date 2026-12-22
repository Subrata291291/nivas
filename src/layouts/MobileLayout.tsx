import { Link, Outlet } from 'react-router-dom'
import { AppBrand } from '../components/domain/AppBrand'
import { ThemeToggle } from '../components/ui/ThemeToggle'

export function MobileLayout() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-page text-content">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
        <AppBrand />
        <ThemeToggle />
      </header>

      <main className="flex-1 px-4 py-6">
        <Outlet />
      </main>

      <nav
        aria-label="Mobile navigation"
        className="flex items-center justify-around border-t border-border bg-surface px-2 py-3"
      >
        <Link to="/m/properties" className="flex flex-col items-center gap-1 text-muted hover:text-content">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            search
          </span>
          <span className="font-label text-label-sm">Search</span>
        </Link>
        <Link to="/m/seller/properties/new" className="flex flex-col items-center gap-1 text-muted hover:text-content">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add_home_work
          </span>
          <span className="font-label text-label-sm">Add property</span>
        </Link>
        <Link to="/" className="flex flex-col items-center gap-1 text-muted hover:text-content">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            public
          </span>
          <span className="font-label text-label-sm">Desktop</span>
        </Link>
      </nav>
    </div>
  )
}
