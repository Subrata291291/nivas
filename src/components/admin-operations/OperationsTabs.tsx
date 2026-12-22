import { Fragment } from 'react'
import { OPERATION_MODULES } from '../../data/adminOperations'
import type { OperationModuleId } from '../../data/adminOperations'
import { cx } from '../../lib/cx'

type OperationsTabsProps = {
  active: OperationModuleId
  onChange: (id: OperationModuleId) => void
}

export function OperationsTabs({ active, onChange }: OperationsTabsProps) {
  return (
    <div className="-mx-4 border-y border-border bg-surface-lowest sm:-mx-6 lg:-mx-6">
      <div className="overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
        <div role="tablist" aria-label="Admin operations modules" className="flex min-w-max items-center gap-1">
          {OPERATION_MODULES.map((module, index) => {
            const previous = OPERATION_MODULES[index - 1]
            const showGroup = !previous || previous.group !== module.group
            const selected = module.id === active

            return (
              <Fragment key={module.id}>
                {showGroup ? (
                  <span className="ml-3 px-2 font-label text-label-sm uppercase tracking-wider text-muted first:ml-0">
                    {module.group}
                  </span>
                ) : null}
                <button
                  type="button"
                  role="tab"
                  id={`ops-tab-${module.id}`}
                  aria-selected={selected}
                  aria-controls={`ops-panel-${module.id}`}
                  onClick={() => onChange(module.id)}
                  className={cx(
                    'flex shrink-0 items-center gap-1.5 rounded px-2.5 py-2 font-label text-label-md transition-colors duration-state-change',
                    selected
                      ? 'bg-brand text-on-brand'
                      : 'text-muted hover:bg-surface-low hover:text-content',
                  )}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {module.icon}
                  </span>
                  <span>{module.label}</span>
                  {module.id === 'approvals' ? (
                    <span className="rounded-full bg-warning px-1.5 py-0.5 font-label text-label-sm text-on-warning tabular-nums">
                      38
                    </span>
                  ) : null}
                </button>
              </Fragment>
            )
          })}
        </div>
      </div>
    </div>
  )
}
