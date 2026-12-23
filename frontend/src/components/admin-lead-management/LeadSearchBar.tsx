import { FOCUS_CLASS } from './classes'

type LeadSearchBarProps = {
  query: string
  onQueryChange: (value: string) => void
}

export function LeadSearchBar({ query, onQueryChange }: LeadSearchBarProps) {
  return (
    <div className="sticky top-[65px] z-20 -mx-4 border-b border-border bg-surface-lowest px-4 py-3 sm:-mx-6 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-xl">
          <span
            aria-hidden="true"
            className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-title-md text-outline"
          >
            search
          </span>
          <input
            id="lead-search-input"
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search lead ID, buyer name, phone, or property..."
            aria-label="Search demo leads"
            className={`w-full rounded border border-border bg-surface-low py-1.5 pl-9 pr-3 font-body text-body-md text-content placeholder:text-muted focus:border-brand focus:ring-1 focus:ring-brand ${FOCUS_CLASS}`}
          />
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 font-label text-label-md text-on-brand-soft md:inline-flex">
            <span aria-hidden="true" className="material-symbols-outlined text-body-md">
              verified_user
            </span>
            <span>Authorized Contact Access · Demo</span>
          </span>
          <span className="rounded-full bg-brand-soft px-2 py-0.5 font-label text-label-sm text-on-brand-soft md:hidden">
            Demo
          </span>
          <div className="flex items-center gap-2 border-l border-border pl-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand font-title text-label-md text-on-brand">
              DA
            </span>
            <span className="hidden font-title text-label-lg text-content sm:inline">Demo Admin</span>
          </div>
        </div>
      </div>
    </div>
  )
}
