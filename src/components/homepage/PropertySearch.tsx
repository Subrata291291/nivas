import { useState } from 'react'
import { BUDGET_OPTIONS, PROPERTY_TYPES, SEARCH_MODES } from '../../data/homepage'
import type { SearchMode } from '../../data/homepage'
import { cx } from '../../lib/cx'
import { Button } from '../ui/Button'

const INPUT_CLASS =
  'w-full rounded border border-border bg-input font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

export function PropertySearch() {
  const [mode, setMode] = useState<SearchMode>('buy')
  const [budget, setBudget] = useState<string>(BUDGET_OPTIONS.buy[0] ?? 'Any budget')

  const selectMode = (nextMode: SearchMode) => {
    setMode(nextMode)
    setBudget(BUDGET_OPTIONS[nextMode][0] ?? 'Any budget')
  }

  return (
    <div className="mt-10 rounded-lg border border-border bg-surface-low p-4 shadow-ambient lg:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Listing intent"
          className="inline-flex rounded border border-border bg-surface-lowest p-1"
        >
          {SEARCH_MODES.map((tab) => {
            const active = mode === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="property-search-form"
                onClick={() => selectMode(tab.id)}
                className={cx(
                  'rounded px-4 py-1.5 font-label text-label-lg transition-colors duration-state-change',
                  active ? 'bg-brand text-on-brand' : 'text-muted hover:text-content',
                )}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <span className="hidden text-body-sm text-muted sm:inline">
          Search by locality, metro corridor, or RERA project name
        </span>
      </div>

      <form
        id="property-search-form"
        onSubmit={(event) => event.preventDefault()}
        className="grid grid-cols-1 items-end gap-3 md:grid-cols-12"
      >
        <div className="md:col-span-5">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">City or locality</span>
            <span className="relative flex items-center">
              <span
                className="material-symbols-outlined pointer-events-none absolute left-3.5 text-title-md text-outline"
                aria-hidden="true"
              >
                location_on
              </span>
              <input
                type="search"
                placeholder="Bandra West, Indiranagar, DLF Phase 5..."
                className={`${INPUT_CLASS} pl-10 pr-3.5 py-2.5`}
              />
            </span>
          </label>
        </div>

        <div className="md:col-span-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Property type</span>
            <select className={`${INPUT_CLASS} px-3 py-2.5`} defaultValue={PROPERTY_TYPES[0]}>
              {PROPERTY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="md:col-span-3">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Budget range</span>
            <select
              id="budget-select"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              className={`${INPUT_CLASS} px-3 py-2.5`}
            >
              {BUDGET_OPTIONS[mode].map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="md:col-span-2">
          <Button type="submit" icon="search" className="w-full">
            Search
          </Button>
        </div>
      </form>
    </div>
  )
}
