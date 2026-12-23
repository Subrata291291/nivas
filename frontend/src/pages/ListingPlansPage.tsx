import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BILLING_CYCLES,
  COMPARISON_DESCRIPTION,
  COMPARISON_HEADERS,
  COMPARISON_NOTE,
  COMPARISON_ROWS,
  COMPARISON_TITLE,
  LISTING_PLANS,
  LISTING_PLAN_BANNER,
  LISTING_PLAN_BANNER_BADGE,
  LISTING_PLAN_CTA_TITLE,
  LISTING_PLAN_OVERLINE,
  LISTING_PLAN_SECTION_LABEL,
  LISTING_PLAN_SUBTITLE,
  LISTING_PLAN_TITLE,
  LISTING_PLAN_TOAST_TITLE,
  listingPlanToastMessage,
} from '../data/listingPlans'
import type {
  BillingCycle,
  ComparisonTone,
  ListingPlan,
  PlanCtaTone,
  PlanFeature,
} from '../data/listingPlans'
import { cx } from '../lib/cx'

const OVERLINE = 'font-label text-label-sm uppercase tracking-wider text-muted'
const CARD = 'flex flex-col justify-between rounded-lg border border-border bg-surface-lowest p-6'

const CTA_TONES: Record<PlanCtaTone, string> = {
  neutral: 'border border-border font-medium text-content hover:bg-surface-low',
  outline: 'border border-brand font-medium text-brand hover:bg-surface-low',
  soft: 'bg-brand-soft font-semibold text-on-brand-soft hover:opacity-90',
  primary: 'bg-brand font-semibold text-on-brand hover:bg-brand-hover',
}

const BADGE_TONES: Record<ListingPlan['badgeTone'], string> = {
  neutral: 'bg-surface-container text-muted',
  success: 'bg-success-container font-semibold text-on-success-container',
  highlight:
    'bg-[var(--nivas-tertiary-container)] font-semibold text-[var(--nivas-on-tertiary-container)]',
}

function cyclePeriod(cycle: BillingCycle): string {
  return BILLING_CYCLES.find((option) => option.id === cycle)?.period ?? '/ month'
}

function featureToneClass(feature: PlanFeature): string {
  return feature.included ? 'text-brand' : 'text-muted'
}

function PlanFeatureItem({ feature }: { feature: PlanFeature }) {
  return (
    <li className="flex items-start gap-2.5 font-body text-body-md text-content">
      <span
        className={cx(
          'material-symbols-outlined mt-0.5 shrink-0 text-[18px]',
          featureToneClass(feature),
        )}
        aria-hidden="true"
      >
        {feature.included ? 'check_circle' : 'remove_circle_outline'}
      </span>
      <span className={feature.included ? undefined : 'text-muted'}>
        {feature.lead ? <strong className="font-semibold">{feature.lead}</strong> : null}
        {feature.lead ? ' ' : null}
        {feature.text}
      </span>
    </li>
  )
}

function comparisonToneClass(tone: ComparisonTone | undefined): string {
  switch (tone) {
    case 'muted':
      return 'text-muted'
    case 'brand':
      return 'font-semibold text-brand tabular-nums'
    case 'semibold':
      return 'font-semibold text-content'
    default:
      return 'text-content'
  }
}

function PlanCard({
  plan,
  cycle,
  onSelect,
}: {
  plan: ListingPlan
  cycle: BillingCycle
  onSelect: (planName: string) => void
}) {
  const price = cycle === 'annual' ? plan.annualPrice : plan.monthlyPrice
  const highlighted = plan.id === 'professional'

  return (
    <article
      data-plan={plan.id}
      className={cx(CARD, highlighted && 'border-2 border-brand')}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-title-lg text-content">{plan.name}</h2>
          <span
            className={cx(
              'rounded-full px-2.5 py-0.5 font-label text-label-sm',
              BADGE_TONES[plan.badgeTone],
            )}
          >
            {plan.badge}
          </span>
        </div>
        <p className="mt-2 font-body text-body-md text-muted">{plan.description}</p>

        <div className="mt-6 border-b border-border pb-6">
          <div className="flex flex-wrap items-baseline gap-1">
            <span
              data-monthly={plan.monthlyPrice}
              data-annual={plan.annualPrice}
              className="font-headline text-headline-lg tabular-nums text-content"
            >
              {price}
            </span>
            <span data-period className="font-body text-body-md text-muted">
              {cyclePeriod(cycle)}
            </span>
          </div>
          <p className="mt-1 font-body text-body-sm text-muted">{plan.note}</p>
        </div>

        <ul className="mt-6 space-y-3">
          {plan.features.map((feature) => (
            <PlanFeatureItem key={feature.text} feature={feature} />
          ))}
        </ul>
      </div>

      {plan.action.kind === 'link' ? (
        <Link
          to={plan.action.to}
          title={LISTING_PLAN_CTA_TITLE}
          className={cx(
            'mt-8 w-full rounded px-4 py-2.5 text-center font-label text-label-lg transition-colors duration-state-change',
            CTA_TONES[plan.action.tone],
          )}
        >
          {plan.action.label}
        </Link>
      ) : (
        <button
          type="button"
          title={LISTING_PLAN_CTA_TITLE}
          onClick={() => onSelect(plan.name)}
          className={cx(
            'mt-8 w-full rounded px-4 py-2.5 text-center font-label text-label-lg transition-colors duration-state-change',
            CTA_TONES[plan.action.tone],
          )}
        >
          {plan.action.label}
        </button>
      )}
    </article>
  )
}

export function ListingPlansPage() {
  const [cycle, setCycle] = useState<BillingCycle>('monthly')
  const [toast, setToast] = useState<string | null>(null)
  const [toastKey, setToastKey] = useState(0)

  useEffect(() => {
    if (toastKey === 0) return
    const timer = window.setTimeout(() => {
      setToast(null)
      setToastKey(0)
    }, 3200)
    return () => window.clearTimeout(timer)
  }, [toastKey])

  const selectPlan = (planName: string) => {
    setToast(listingPlanToastMessage(planName))
    setToastKey((key) => key + 1)
  }

  return (
    <div className="listing-plans-layout mx-auto max-w-7xl space-y-8">
      <div className="flex flex-col gap-3 rounded-md border border-border bg-warning-container px-4 py-3 text-on-warning-container sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">
            info
          </span>
          <p className="font-body text-body-md font-medium">{LISTING_PLAN_BANNER}</p>
        </div>
        <span className="self-start rounded-full bg-surface-lowest px-2.5 py-1 font-label text-label-sm uppercase tracking-wider text-content sm:self-center">
          {LISTING_PLAN_BANNER_BADGE}
        </span>
      </div>

      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className={cx(OVERLINE, 'mb-1 text-brand')}>{LISTING_PLAN_OVERLINE}</p>
          <h1 className="font-headline text-headline-lg text-content">{LISTING_PLAN_TITLE}</h1>
          <p className="mt-1 max-w-2xl font-body text-body-lg text-muted">
            {LISTING_PLAN_SUBTITLE}
          </p>
        </div>

        <div
          role="group"
          aria-label="Billing period"
          className="inline-flex items-center self-start rounded-full border border-border bg-surface-container p-1 md:self-auto"
        >
          {BILLING_CYCLES.map((option) => {
            const active = cycle === option.id
            return (
              <button
                key={option.id}
                id={option.id === 'monthly' ? 'btnMonthly' : 'btnAnnual'}
                type="button"
                aria-pressed={active}
                onClick={() => setCycle(option.id)}
                className={cx(
                  'rounded-full px-4 py-2 font-label text-label-lg font-medium transition-all duration-state-change',
                  option.savingsBadge && 'flex items-center gap-1.5',
                  active
                    ? 'bg-surface-lowest text-content shadow-sm'
                    : 'text-muted hover:text-content',
                )}
              >
                {option.label}
                {option.savingsBadge ? (
                  <span className="rounded-full bg-success-container px-2 py-0.5 font-label text-label-sm text-on-success-container">
                    {option.savingsBadge}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4" aria-label={LISTING_PLAN_SECTION_LABEL}>
        {LISTING_PLANS.map((plan) => (
          <PlanCard key={plan.id} plan={plan} cycle={cycle} onSelect={selectPlan} />
        ))}
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-surface-lowest">
        <div className="flex flex-col gap-2 border-b border-border px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-headline text-headline-sm text-content">{COMPARISON_TITLE}</h2>
            <p className="font-body text-body-md text-muted">{COMPARISON_DESCRIPTION}</p>
          </div>
          <span className="font-label text-label-sm text-muted">{COMPARISON_NOTE}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-body text-body-md">
            <thead>
              <tr className="border-b border-border bg-surface-low font-label text-label-sm uppercase tracking-wider text-muted">
                {COMPARISON_HEADERS.map((header, index) => (
                  <th
                    key={header}
                    scope="col"
                    className={cx(
                      'py-3.5 font-semibold',
                      index === 0 || index === COMPARISON_HEADERS.length - 1 ? 'px-6' : 'px-4',
                      index === 3 && 'text-brand',
                    )}
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {COMPARISON_ROWS.map((row, rowIndex) => (
                <tr key={row.feature}>
                  <th
                    scope="row"
                    className="px-6 py-3.5 font-medium text-content"
                  >
                    {row.feature}
                  </th>
                  {row.values.map((value, valueIndex) => (
                    <td
                      key={`${row.feature}-${COMPARISON_HEADERS[valueIndex + 1]}`}
                      className={cx(
                        'py-3.5',
                        valueIndex === row.values.length - 1 ? 'px-6' : 'px-4',
                        comparisonToneClass(value.tone),
                        rowIndex === 0 && 'tabular-nums',
                      )}
                    >
                      {value.text}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {toast ? (
        <div
          id="planToast"
          role="status"
          aria-live="polite"
          title={LISTING_PLAN_TOAST_TITLE}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-md bg-sidebar-inverse px-4 py-3 font-body text-body-md text-on-sidebar-inverse shadow-lg"
        >
          <span
            className="material-symbols-outlined text-[20px] text-[var(--nivas-inverse-primary)]"
            aria-hidden="true"
          >
            check_circle
          </span>
          <span id="planToastText">{toast}</span>
        </div>
      ) : null}
    </div>
  )
}
