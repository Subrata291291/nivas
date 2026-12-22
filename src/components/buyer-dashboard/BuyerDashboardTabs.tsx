import { BUYER_MODULES } from '../../data/buyerDashboard'
import type { BuyerModuleId } from '../../data/buyerDashboard'
import { cx } from '../../lib/cx'

type BuyerDashboardTabsProps = {
  active: BuyerModuleId
  onChange: (id: BuyerModuleId) => void
}

export function BuyerDashboardTabs({ active, onChange }: BuyerDashboardTabsProps) {
  return (
    <div className="-mx-4 border-y border-border bg-surface-lowest sm:-mx-6 lg:-mx-8">
      <div className="overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
        <div role="tablist" aria-label="Dashboard sections" className="flex min-w-max items-center gap-1">
          {BUYER_MODULES.map((module) => {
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
                id={`buyer-tab-${module.id}`}
                aria-selected={selected}
                aria-controls={`buyer-panel-${module.id}`}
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
