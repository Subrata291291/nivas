import type { LeadStatus } from '../../data/adminLeads'

export const FOCUS_CLASS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'

export const SELECT_CLASS =
  'rounded border border-border bg-surface-lowest px-3 py-1.5 font-label font-normal text-label-md text-content focus:border-brand focus:ring-1 focus:ring-brand'

export const INPUT_CLASS =
  'w-full rounded border border-border bg-surface-lowest px-3 py-2 font-body text-body-sm text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

export function statusBadgeClass(status: LeadStatus): string {
  if (status === 'Qualified' || status === 'Converted') {
    return 'bg-success-container text-on-success-container'
  }
  if (status === 'Negotiation') {
    return 'bg-warning-container text-on-warning-container'
  }
  if (status === 'Lost') {
    return 'bg-error-container text-on-error-container'
  }
  if (status === 'New') {
    return 'bg-brand text-on-brand'
  }
  if (status === 'Visit Scheduled') {
    return 'bg-brand-soft text-on-brand-soft'
  }
  return 'bg-surface-container text-content'
}
