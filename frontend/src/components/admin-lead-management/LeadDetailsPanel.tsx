import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import {
  BROKER_OPTIONS,
  INITIAL_ACTIVITIES,
  LEAD_STATUSES,
} from '../../data/adminLeads'
import type { Lead, LeadStatus } from '../../data/adminLeads'
import { cx } from '../../lib/cx'
import { FOCUS_CLASS, INPUT_CLASS, SELECT_CLASS, statusBadgeClass } from './classes'

type Activity = {
  title: string
  meta: string
}

type LeadDetailsPanelProps = {
  lead: Lead
}

export function LeadDetailsPanel({ lead }: LeadDetailsPanelProps) {
  const [status, setStatus] = useState<LeadStatus>(lead.status)
  const [broker, setBroker] = useState(lead.broker)
  const [followup, setFollowup] = useState(lead.followupDate)
  const [note, setNote] = useState('')
  const [activities, setActivities] = useState<Activity[]>([...INITIAL_ACTIVITIES])
  const [notice, setNotice] = useState('')

  function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = note.trim()
    if (!value) return
    setActivities((current) => [
      { title: value, meta: 'By Demo Admin · Just now' },
      ...current,
    ])
    setNote('')
  }

  return (
    <aside>
      <Card aria-label="Lead details panel" className="flex flex-col gap-5 rounded! p-5">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span id="det-id" className="font-mono text-mono-sm text-brand">
              {lead.id}
            </span>
            <span aria-hidden="true" className="text-muted">
              ·
            </span>
            <span id="det-source" className="text-body-sm text-muted">
              {lead.source}
            </span>
          </div>
          <h2 id="det-buyer-name" className="mt-0.5 font-headline text-headline-sm text-content">
            {lead.buyer}
          </h2>
        </div>
        <span
          id="det-status-badge"
          className={cx(
            'shrink-0 rounded-full px-2.5 py-1 font-label text-label-md',
            statusBadgeClass(status),
          )}
        >
          {status}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-muted">Lead status</span>
          <select
            id="det-status-select"
            value={status}
            onChange={(event) => setStatus(event.target.value as LeadStatus)}
            className={cx(SELECT_CLASS, 'w-full py-2 font-body text-body-sm', FOCUS_CLASS)}
          >
            {LEAD_STATUSES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-muted">Assigned broker</span>
          <select
            id="det-broker-select"
            value={broker}
            onChange={(event) => setBroker(event.target.value)}
            className={cx(SELECT_CLASS, 'w-full py-2 font-body text-body-sm', FOCUS_CLASS)}
          >
            {BROKER_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1 rounded bg-surface-low p-3.5">
          <span className="font-label text-label-md text-brand">Buyer Contact (Demo Only)</span>
          <p id="det-buyer-phone" className="break-words font-title text-title-sm tabular-nums text-content">
            {lead.buyerPhone}
          </p>
          <p id="det-buyer-email" className="truncate text-body-sm text-muted" title={lead.buyerEmail}>
            {lead.buyerEmail}
          </p>
        </div>
        <div className="flex flex-col gap-1 rounded bg-surface-low p-3.5">
          <span className="font-label text-label-md text-brand">Seller / Broker Contact</span>
          <p id="det-seller-phone" className="break-words font-title text-title-sm tabular-nums text-content">
            {lead.sellerPhone}
          </p>
          <p id="det-seller-email" className="truncate text-body-sm text-muted" title={lead.sellerEmail}>
            {lead.sellerEmail}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1 rounded border border-border p-3.5">
        <span className="font-label text-label-md text-muted">Property</span>
        <p id="det-prop" className="font-title text-title-sm text-content">
          {lead.propertyName} ({lead.propertyMeta})
        </p>
        <p className="text-body-sm text-muted">Private address: {lead.privateAddress}</p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="flex min-w-[140px] flex-1 flex-col gap-1">
          <span className="font-label text-label-md text-muted">Follow-up date</span>
          <input
            id="det-followup"
            type="date"
            value={followup}
            onChange={(event) => setFollowup(event.target.value)}
            className={cx(INPUT_CLASS, 'py-1.5 tabular-nums', FOCUS_CLASS)}
          />
        </label>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="h-9 px-3 text-label-md!"
            onClick={() => setNotice('Demo only — no call was placed and no contact details were used.')}
          >
            Call buyer
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="h-9 px-3 text-label-md!"
            onClick={() => setNotice('Demo only — no broker was contacted and nothing was sent.')}
          >
            Contact broker
          </Button>
        </div>
      </div>

      {notice ? (
        <p role="status" className="font-label text-label-md text-muted">
          {notice}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 border-t border-border pt-2">
        <span className="font-label text-label-md text-content">Internal admin notes</span>
        <form onSubmit={addNote} className="flex gap-2">
          <input
            id="admin-note-input"
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Add follow-up note or verification update..."
            className={cx(INPUT_CLASS, 'flex-1')}
            aria-label="Add internal admin note"
            aria-describedby="admin-note-demo"
          />
          <Button
            type="submit"
            variant="tertiary"
            size="sm"
            className="h-9 shrink-0 bg-brand-soft px-3.5 text-label-md! text-on-brand-soft hover:bg-brand-soft"
          >
            Add note
          </Button>
        </form>
        <span id="admin-note-demo" className="sr-only">
          Notes are local to this demo and are not saved.
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-label text-label-md text-muted">Activity history</span>
        <ul id="activity-list" aria-live="polite" className="flex flex-col gap-2 text-body-sm">
          {activities.map((activity, index) => (
            <li
              key={`${activity.title}-${index}`}
              className="rounded border border-border bg-surface-low p-2.5"
            >
              <p className="font-title text-content">{activity.title}</p>
              <p className="text-muted">{activity.meta}</p>
            </li>
          ))}
        </ul>
      </div>
      </Card>
    </aside>
  )
}
