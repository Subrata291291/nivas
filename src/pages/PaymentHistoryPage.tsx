import { useEffect, useState } from 'react'
import {
  PAYMENT_HISTORY_BADGE,
  PAYMENT_HISTORY_CATEGORY_OPTIONS,
  PAYMENT_HISTORY_CTA_TITLE,
  PAYMENT_HISTORY_HEADERS,
  PAYMENT_HISTORY_INVOICES,
  PAYMENT_HISTORY_KPIS,
  PAYMENT_HISTORY_NEXT_TITLE,
  PAYMENT_HISTORY_NOTICE,
  PAYMENT_HISTORY_OVERLINE,
  PAYMENT_HISTORY_PAGINATION_LABEL,
  PAYMENT_HISTORY_SEARCH_PLACEHOLDER,
  PAYMENT_HISTORY_STATUS_OPTIONS,
  PAYMENT_HISTORY_TITLE,
  PAYMENT_HISTORY_TOAST_TITLE,
  paymentHistoryToastMessage,
} from '../data/paymentHistory'
import type {
  FilterOption,
  PaymentCategory,
  PaymentInvoice,
  PaymentKpi,
  PaymentStatus,
} from '../data/paymentHistory'
import { cx } from '../lib/cx'

const OVERLINE = 'font-label text-label-sm uppercase tracking-wider text-muted'

const KPI_TONES: Record<PaymentKpi['tone'], string> = {
  default: 'text-content',
  success: 'text-success',
  warning: 'text-warning',
}

const STATUS_TONES: Record<PaymentStatus, string> = {
  Paid: 'bg-success-container text-on-success-container',
  Pending: 'bg-warning-container text-on-warning-container',
  Refunded: 'bg-surface-container text-muted',
}

type CategoryFilter = 'all' | PaymentCategory
type StatusFilter = 'all' | PaymentStatus

function invoiceSearchText(invoice: PaymentInvoice): string {
  return [
    invoice.id,
    invoice.date,
    invoice.category,
    invoice.description,
    invoice.method,
    invoice.amount,
    invoice.status,
    invoice.receiptAction,
  ]
    .join('')
    .toLowerCase()
}

function KpiCard({ kpi }: { kpi: PaymentKpi }) {
  return (
    <div className="rounded-lg border border-border bg-surface-lowest p-5">
      <p className="font-label text-label-sm uppercase tracking-wider text-muted">{kpi.label}</p>
      <p
        className={cx(
          'mt-2 font-headline',
          kpi.valueSize === 'headline' ? 'text-headline-md tabular-nums' : 'text-title-lg',
          KPI_TONES[kpi.tone],
        )}
      >
        {kpi.value}
      </p>
      <p className="mt-1 font-body text-body-sm text-muted">{kpi.note}</p>
    </div>
  )
}

function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string
  label: string
  value: string
  options: ReadonlyArray<FilterOption>
  onChange: (value: string) => void
}) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="rounded border border-border bg-surface px-3 py-2 font-body text-body-md text-content"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

export function PaymentHistoryPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [toast, setToast] = useState<string | null>(null)
  const [toastKey, setToastKey] = useState(0)

  useEffect(() => {
    if (toastKey === 0) return
    const timer = window.setTimeout(() => {
      setToast(null)
      setToastKey(0)
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [toastKey])

  const search = query.toLowerCase()
  const visibleInvoices = PAYMENT_HISTORY_INVOICES.filter(
    (invoice) =>
      invoiceSearchText(invoice).includes(search) &&
      (category === 'all' || invoice.category === category) &&
      (status === 'all' || invoice.status === status),
  )

  const showReceipt = (invoice: PaymentInvoice) => {
    setToast(paymentHistoryToastMessage(invoice.id))
    setToastKey((key) => key + 1)
  }

  return (
    <div className="payment-history-layout mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 rounded-md border border-border bg-warning-container px-4 py-3 text-on-warning-container sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">
            info
          </span>
          <p className="font-body text-body-md font-medium">{PAYMENT_HISTORY_NOTICE}</p>
        </div>
        <span className="self-start rounded-full bg-surface-lowest px-2.5 py-1 font-label text-label-sm uppercase tracking-wider text-content sm:self-center">
          {PAYMENT_HISTORY_BADGE}
        </span>
      </div>

      <div>
        <p className={cx(OVERLINE, 'mb-1 text-brand')}>{PAYMENT_HISTORY_OVERLINE}</p>
        <h1 className="font-headline text-headline-lg text-content">{PAYMENT_HISTORY_TITLE}</h1>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Payment summary">
        {PAYMENT_HISTORY_KPIS.map((kpi) => (
          <KpiCard key={kpi.id} kpi={kpi} />
        ))}
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface-lowest p-4 md:flex-row md:items-center md:justify-between">
        <div className="relative max-w-md flex-1">
          <span
            className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-muted"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="searchInvoice"
            type="text"
            value={query}
            placeholder={PAYMENT_HISTORY_SEARCH_PLACEHOLDER}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full rounded border border-border bg-surface py-2 pl-9 pr-3 font-body text-body-md text-content focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <FilterSelect
            id="categoryFilter"
            label="Filter by category"
            value={category}
            options={PAYMENT_HISTORY_CATEGORY_OPTIONS}
            onChange={(value) => setCategory(value as CategoryFilter)}
          />
          <FilterSelect
            id="statusFilter"
            label="Filter by status"
            value={status}
            options={PAYMENT_HISTORY_STATUS_OPTIONS}
            onChange={(value) => setStatus(value as StatusFilter)}
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-surface-lowest">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-body text-body-md">
            <thead>
              <tr className="border-b border-border bg-surface-low font-label text-label-sm uppercase tracking-wider text-muted">
                {PAYMENT_HISTORY_HEADERS.map((header, index) => {
                  const edge = index === 0 || index === PAYMENT_HISTORY_HEADERS.length - 1
                  const right = index === 5 || index === PAYMENT_HISTORY_HEADERS.length - 1
                  return (
                    <th
                      key={header}
                      scope="col"
                      className={cx(
                        'py-3.5 font-semibold',
                        edge ? 'px-5' : 'px-4',
                        right && 'text-right',
                      )}
                    >
                      {header}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody id="invoiceTableBody" className="divide-y divide-border text-body-md">
              {visibleInvoices.map((invoice) => (
                <tr key={invoice.id} data-category={invoice.category} data-status={invoice.status}>
                  <td className="px-5 py-3.5 font-mono text-mono-sm text-content">{invoice.id}</td>
                  <td className="px-4 py-3.5 tabular-nums text-muted">{invoice.date}</td>
                  <td className="px-4 py-3.5">{invoice.category}</td>
                  <td className="px-4 py-3.5 font-medium text-content">{invoice.description}</td>
                  <td className="px-4 py-3.5 text-muted">{invoice.method}</td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                    {invoice.amount}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={cx(
                        'rounded-full px-2.5 py-0.5 font-label text-label-sm font-medium',
                        STATUS_TONES[invoice.status],
                      )}
                    >
                      {invoice.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      title={PAYMENT_HISTORY_CTA_TITLE}
                      onClick={() => showReceipt(invoice)}
                      className="whitespace-nowrap font-label text-label-md font-medium text-brand hover:underline"
                    >
                      {invoice.receiptAction}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-border px-5 py-3.5 font-body text-body-sm text-muted">
          <span>{PAYMENT_HISTORY_PAGINATION_LABEL}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled
              className="cursor-not-allowed rounded border border-border bg-surface-low px-3 py-1.5 text-muted"
            >
              Previous
            </button>
            <button
              type="button"
              title={PAYMENT_HISTORY_NEXT_TITLE}
              className="rounded border border-border bg-surface-lowest px-3 py-1.5 text-content hover:bg-surface-low"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {toast ? (
        <div
          id="payToast"
          role="status"
          aria-live="polite"
          title={PAYMENT_HISTORY_TOAST_TITLE}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-md bg-sidebar-inverse px-4 py-3 font-body text-body-md text-on-sidebar-inverse shadow-lg"
        >
          <span
            className="material-symbols-outlined text-[20px] text-[var(--nivas-inverse-primary)]"
            aria-hidden="true"
          >
            receipt_long
          </span>
          <span id="payToastText">{toast}</span>
        </div>
      ) : null}
    </div>
  )
}
