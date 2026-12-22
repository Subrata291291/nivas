import { Card } from '../ui/Card'
import { FOCUS_CLASS, SELECT_CLASS } from './classes'
import { LEAD_SOURCES, LEAD_STATUSES, LEAD_SORT_OPTIONS } from '../../data/adminLeads'
import type { LeadSort, LeadSource, LeadStatus } from '../../data/adminLeads'
import { cx } from '../../lib/cx'

type LeadFiltersProps = {
  status: LeadStatus | 'all'
  source: LeadSource | 'all'
  sort: LeadSort
  visibleCount: number
  onStatusChange: (value: LeadStatus | 'all') => void
  onSourceChange: (value: LeadSource | 'all') => void
  onSortChange: (value: LeadSort) => void
}

export function LeadFilters({
  status,
  source,
  sort,
  visibleCount,
  onStatusChange,
  onSourceChange,
  onSortChange,
}: LeadFiltersProps) {
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 rounded! p-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          id="status-filter"
          aria-label="Filter by lead status"
          value={status}
          onChange={(event) => onStatusChange(event.target.value as LeadStatus | 'all')}
          className={cx(SELECT_CLASS, 'h-8 w-[116px] shrink-0 bg-surface-low! text-body-sm leading-[18px]')}
        >
          <option value="all">Status: All (8)</option>
          {LEAD_STATUSES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <select
          id="source-filter"
          aria-label="Filter by lead source"
          value={source}
          onChange={(event) => onSourceChange(event.target.value as LeadSource | 'all')}
          className={cx(SELECT_CLASS, 'h-8 w-[116px] shrink-0 bg-surface-low! text-body-sm leading-[18px]')}
        >
          <option value="all">Source: All</option>
          {LEAD_SOURCES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <select
          id="lead-sort"
          aria-label="Sort leads"
          value={sort}
          onChange={(event) => onSortChange(event.target.value as LeadSort)}
          className={cx(SELECT_CLASS, 'h-8 w-[116px] shrink-0 bg-surface-low! text-body-sm leading-[18px]')}
        >
          {LEAD_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <span className="text-body-sm tabular-nums text-muted">
        Showing 1–{visibleCount} of 460 leads
      </span>
    </Card>
  )
}

export { FOCUS_CLASS }
