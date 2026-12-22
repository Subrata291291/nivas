import { SELLER_MODULES } from '../../data/sellerBrokerDashboard'
import type { SellerModuleId } from '../../data/sellerBrokerDashboard'
import { cx } from '../../lib/cx'

type SellerBrokerTabsProps = {
  active: SellerModuleId
  onChange: (id: SellerModuleId) => void
}

export function SellerBrokerTabs({ active, onChange }: SellerBrokerTabsProps) {
  return (
    <div className="-mx-4 border-y border-border bg-surface-lowest sm:-mx-6 lg:-mx-8">
      <div className="overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
        <div
          role="tablist"
          aria-label="Seller and broker sections"
          className="flex min-w-max items-center gap-1"
        >
          {SELLER_MODULES.map((module) => {
            const selected = module.id === active
            const countTone =
              'tone' in module && module.tone === 'brand'
                ? 'bg-brand text-on-brand'
                : 'bg-surface-container text-content'

            return (
              <button
                key={module.id}
                type="button"
                role="tab"
                id={`seller-tab-${module.id}`}
                aria-selected={selected}
                aria-controls={`seller-panel-${module.id}`}
                onClick={() => onChange(module.id)}
                className={cx(
                  'flex shrink-0 items-center gap-2.5 rounded px-3 py-2.5 font-label text-label-lg transition-colors duration-state-change',
                  selected
                    ? 'bg-brand-soft text-on-brand-soft'
                    : 'text-muted hover:bg-surface-low hover:text-content',
                )}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {module.icon}
                </span>
                <span>{module.label}</span>
                {'count' in module ? (
                  <span
                    className={cx(
                      'rounded-full px-2 py-0.5 font-label text-label-md tabular-nums',
                      countTone,
                    )}
                  >
                    {module.count}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
