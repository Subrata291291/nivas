import type { KeyboardEvent } from 'react'
import { Card } from '../ui/Card'
import type { Lead } from '../../data/adminLeads'
import { cx } from '../../lib/cx'
import { FOCUS_CLASS, statusBadgeClass } from './classes'

type LeadTableProps = {
  leads: readonly Lead[]
  selectedId: string
  onSelect: (lead: Lead) => void
}

export function LeadTable({ leads, selectedId, onSelect }: LeadTableProps) {
  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, lead: Lead) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(lead)
    }
  }

  return (
    <Card className="overflow-hidden rounded!">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[398px] table-fixed border-collapse text-left text-body-sm sm:min-w-0">
          <colgroup>
            <col className="w-[27%] sm:w-[25%]" />
            <col className="w-[24%] sm:w-[31%]" />
            <col className="w-[19%] sm:w-[17%]" />
            <col className="w-[29%] sm:w-[27%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-border bg-surface-low font-label text-label-md text-muted">
              <th scope="col" className="px-4 py-3">
                Lead &amp; Buyer
              </th>
              <th scope="col" className="px-4 py-3">
                Property
              </th>
              <th scope="col" className="px-4 py-3">
                Follow-up
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {leads.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted">
                  No demo leads match the current filters.
                </td>
              </tr>
            ) : (
              leads.map((lead) => {
                const selected = lead.id === selectedId
                return (
                  <tr
                    key={lead.id}
                    tabIndex={0}
                    aria-label={`Select demo lead ${lead.buyer}, ${lead.id}`}
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => onSelect(lead)}
                    onKeyDown={(event) => handleRowKeyDown(event, lead)}
                    className={cx(
                      'cursor-pointer transition-colors duration-state-change hover:bg-surface-low',
                      selected && 'bg-surface-low',
                      FOCUS_CLASS,
                    )}
                  >
                    <td className="px-4 py-3">
                      <p className="font-title text-content">{lead.buyer}</p>
                      <p className="font-mono text-mono-sm text-muted">{lead.id}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-content">{lead.propertyName}</p>
                      <p className="text-muted">{lead.propertyMeta}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-content">{lead.followupLabel}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cx(
                          'rounded-full px-2 py-0.5 font-label text-label-md',
                          statusBadgeClass(lead.status),
                        )}
                      >
                        {lead.status}
                      </span>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-body-sm">
        <span className="text-muted">
          <span className="tabular-nums">Page 1 of 58</span>
          <span className="font-label text-label-sm"> · demo pagination inactive</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled
            title="Demo preview — pagination is inactive"
            className="rounded border border-border bg-surface-low px-2.5 py-1 text-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            Prev
          </button>
          <button
            type="button"
            aria-disabled="true"
            title="Demo preview — pagination is inactive"
            className={cx(
              'cursor-not-allowed rounded bg-brand px-2.5 py-1 font-label text-label-md tabular-nums text-on-brand',
              FOCUS_CLASS,
            )}
          >
            1
          </button>
          <button
            type="button"
            aria-disabled="true"
            title="Demo preview — pagination is inactive"
            className={cx(
              'cursor-not-allowed rounded border border-border px-2.5 py-1 tabular-nums text-content',
              FOCUS_CLASS,
            )}
          >
            2
          </button>
          <button
            type="button"
            aria-disabled="true"
            title="Demo preview — pagination is inactive"
            className={cx(
              'cursor-not-allowed rounded border border-border px-2.5 py-1 text-content',
              FOCUS_CLASS,
            )}
          >
            Next
          </button>
        </div>
      </div>
    </Card>
  )
}
