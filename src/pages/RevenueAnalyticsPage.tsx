import {
  LEDGER_HEADERS,
  LEDGER_NOTE,
  LEDGER_ROWS,
  LEDGER_TITLE,
  REVENUE_ANALYTICS_BADGE,
  REVENUE_ANALYTICS_CITY_OPTIONS,
  REVENUE_ANALYTICS_FILTER_TITLE,
  REVENUE_ANALYTICS_KPIS,
  REVENUE_ANALYTICS_NOTICE,
  REVENUE_ANALYTICS_OVERLINE,
  REVENUE_ANALYTICS_PERIOD_OPTIONS,
  REVENUE_ANALYTICS_TITLE,
  REVENUE_STREAMS,
  REVENUE_STREAMS_TOTAL,
  TOP_CITIES,
  TOP_CITIES_NOTE,
  TOP_CITIES_TITLE,
} from '../data/revenueAnalytics'
import type { RevenueBar, RevenueBarTone, RevenueKpi, RevenueKpiTone } from '../data/revenueAnalytics'
import { cx } from '../lib/cx'

const OVERLINE = 'font-label text-label-sm uppercase tracking-wider text-muted'
const PANEL = 'space-y-5 rounded-lg border border-border bg-surface-lowest p-6'
const TRACK = 'h-3 w-full overflow-hidden rounded-full bg-surface-container'

const KPI_VALUE_TONES: Record<RevenueKpiTone, string> = {
  default: 'text-content',
  success: 'text-content',
  brand: 'text-brand',
}

const KPI_NOTE_TONES: Record<RevenueKpiTone, string> = {
  default: 'text-muted',
  success: 'text-success',
  brand: 'text-muted',
}

const BAR_TONES: Record<RevenueBarTone, string> = {
  brand: 'bg-brand',
  'brand-container': 'bg-brand-hover',
  secondary: 'bg-brand-muted',
  warning: 'bg-warning',
}

function KpiCard({ kpi }: { kpi: RevenueKpi }) {
  return (
    <div className="rounded-lg border border-border bg-surface-lowest p-5">
      <p className="font-label text-label-sm uppercase tracking-wider text-muted">{kpi.label}</p>
      <p className={cx('mt-2 font-headline text-headline-md tabular-nums', KPI_VALUE_TONES[kpi.tone])}>
        {kpi.value}
      </p>
      <p className={cx('mt-1 font-body text-body-sm', KPI_NOTE_TONES[kpi.tone])}>{kpi.note}</p>
    </div>
  )
}

function BarRow({ bar }: { bar: RevenueBar }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between font-body text-body-md">
        <span className="font-medium text-content">{bar.label}</span>
        <span className="font-semibold tabular-nums">{bar.value}</span>
      </div>
      <div className={TRACK}>
        <div className={cx('h-full rounded-full', BAR_TONES[bar.tone])} style={{ width: bar.width }} />
      </div>
    </div>
  )
}

export function RevenueAnalyticsPage() {
  return (
    <div className="revenue-analytics-layout mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 rounded-md border border-border bg-warning-container px-4 py-3 text-on-warning-container sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">
            info
          </span>
          <p className="font-body text-body-md font-medium">{REVENUE_ANALYTICS_NOTICE}</p>
        </div>
        <span className="self-start rounded-full bg-surface-lowest px-2.5 py-1 font-label text-label-sm uppercase tracking-wider text-content sm:self-center">
          {REVENUE_ANALYTICS_BADGE}
        </span>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className={cx(OVERLINE, 'mb-1 text-brand')}>{REVENUE_ANALYTICS_OVERLINE}</p>
          <h1 className="font-headline text-headline-lg text-content">{REVENUE_ANALYTICS_TITLE}</h1>
        </div>
        <div className="flex items-center gap-3">
          <select
            id="periodFilter"
            aria-label="Time period"
            title={REVENUE_ANALYTICS_FILTER_TITLE}
            defaultValue={REVENUE_ANALYTICS_PERIOD_OPTIONS[0]}
            className="rounded border border-border bg-surface-lowest px-3 py-2 font-body text-body-md text-content"
          >
            {REVENUE_ANALYTICS_PERIOD_OPTIONS.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
          <select
            id="cityFilter"
            aria-label="City filter"
            title={REVENUE_ANALYTICS_FILTER_TITLE}
            defaultValue={REVENUE_ANALYTICS_CITY_OPTIONS[0]}
            className="rounded border border-border bg-surface-lowest px-3 py-2 font-body text-body-md text-content"
          >
            {REVENUE_ANALYTICS_CITY_OPTIONS.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Revenue summary">
        {REVENUE_ANALYTICS_KPIS.map((kpi) => (
          <KpiCard key={kpi.id} kpi={kpi} />
        ))}
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2" aria-label="Revenue breakdowns">
        <div className={PANEL}>
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-content">Revenue by Stream</h2>
            <span className="font-mono text-mono-sm tabular-nums text-muted">
              {REVENUE_STREAMS_TOTAL}
            </span>
          </div>
          <div className="space-y-4">
            {REVENUE_STREAMS.map((bar) => (
              <BarRow key={bar.id} bar={bar} />
            ))}
          </div>
        </div>

        <div className={PANEL}>
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-content">{TOP_CITIES_TITLE}</h2>
            <span className="font-label text-label-sm text-muted">{TOP_CITIES_NOTE}</span>
          </div>
          <div className="space-y-4">
            {TOP_CITIES.map((bar) => (
              <BarRow key={bar.id} bar={bar} />
            ))}
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-surface-lowest">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="font-headline text-headline-sm text-content">{LEDGER_TITLE}</h2>
          <span className="font-label text-label-sm text-muted">{LEDGER_NOTE}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-body text-body-md">
            <thead>
              <tr className="border-b border-border bg-surface-low font-label text-label-sm uppercase tracking-wider text-muted">
                {LEDGER_HEADERS.map((header, index) => {
                  const edge = index === 0 || index === LEDGER_HEADERS.length - 1
                  return (
                    <th
                      key={header}
                      scope="col"
                      className={cx(
                        'py-3.5 font-semibold',
                        edge ? 'px-6' : 'px-4',
                        index !== 0 && 'text-right',
                      )}
                    >
                      {header}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-body-md tabular-nums">
              {LEDGER_ROWS.map((row) => (
                <tr key={row.month}>
                  <td className="px-6 py-3.5 font-medium text-content">{row.month}</td>
                  <td className="px-4 py-3.5 text-right">{row.subscriptions}</td>
                  <td className="px-4 py-3.5 text-right">{row.boosts}</td>
                  <td className="px-4 py-3.5 text-right">{row.leadFees}</td>
                  <td className="px-4 py-3.5 text-right">{row.commissions}</td>
                  <td className="px-4 py-3.5 text-right font-semibold text-content">{row.total}</td>
                  <td className="px-6 py-3.5 text-right font-medium text-success">{row.growth}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
