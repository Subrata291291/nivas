import { useEffect, useState } from 'react'
import {
  FEATURED_BANNER,
  FEATURED_BOOSTS,
  FEATURED_CREDIT_NOTE,
  FEATURED_DEFAULT_BOOST_ID,
  FEATURED_DEFAULT_LISTING_ID,
  FEATURED_ELIGIBLE_COUNT,
  FEATURED_LISTINGS,
  FEATURED_OVERLINE,
  FEATURED_PURCHASE_TITLE,
  FEATURED_SUBTITLE,
  FEATURED_TITLE,
  FEATURED_TOAST,
  featuredGst,
  formatFeaturedINR,
} from '../data/featuredListingPurchase'
import { cx } from '../lib/cx'

const SECTION = 'space-y-4 rounded-lg border border-border bg-surface-lowest p-6'
const OVERLINE = 'font-label text-label-sm uppercase tracking-wider text-muted'

export function FeaturedListingPurchasePage() {
  const [selectedListingId, setSelectedListingId] = useState<string>(FEATURED_DEFAULT_LISTING_ID)
  const [selectedBoostId, setSelectedBoostId] = useState<string>(FEATURED_DEFAULT_BOOST_ID)
  const [toastKey, setToastKey] = useState(0)

  useEffect(() => {
    if (toastKey === 0) return
    const timer = window.setTimeout(() => setToastKey(0), 3200)
    return () => window.clearTimeout(timer)
  }, [toastKey])

  const selectedListing =
    FEATURED_LISTINGS.find((listing) => listing.id === selectedListingId) ?? FEATURED_LISTINGS[0]
  const selectedBoost =
    FEATURED_BOOSTS.find((boost) => boost.id === selectedBoostId) ?? FEATURED_BOOSTS[0]
  const gst = featuredGst(selectedBoost.price)
  const total = selectedBoost.price + gst

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-3 rounded-md border border-border bg-warning-container px-4 py-3 text-on-warning-container sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">
            info
          </span>
          <p className="font-body text-body-md font-medium">{FEATURED_BANNER}</p>
        </div>
        <span className="self-start rounded-full bg-surface-lowest px-2.5 py-1 font-label text-label-sm uppercase tracking-wider text-content sm:self-center">
          Illustrative
        </span>
      </div>

      <div>
        <p className={cx(OVERLINE, 'mb-1 text-brand')}>{FEATURED_OVERLINE}</p>
        <h1 className="font-headline text-headline-lg text-content">{FEATURED_TITLE}</h1>
        <p className="mt-1 font-body text-body-lg text-muted">{FEATURED_SUBTITLE}</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <section className={SECTION} aria-labelledby="featured-select-property-heading">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="featured-select-property-heading"
                className="font-headline text-headline-sm text-content"
              >
                1. Select Active Property
              </h2>
              <span className="font-label text-label-sm text-muted">{FEATURED_ELIGIBLE_COUNT}</span>
            </div>

            <div id="propertyList" className="space-y-3">
              {FEATURED_LISTINGS.map((listing) => {
                const selected = listing.id === selectedListing.id
                return (
                  <label
                    key={listing.id}
                    className={cx(
                      'flex cursor-pointer items-center gap-4 rounded-md p-4 transition-colors duration-state-change',
                      selected
                        ? 'border-2 border-brand bg-surface-low'
                        : 'border border-border bg-surface-lowest hover:bg-surface-low',
                    )}
                  >
                    <input
                      type="radio"
                      name="property"
                      value={listing.summary}
                      checked={selected}
                      onChange={() => setSelectedListingId(listing.id)}
                      className="h-4 w-4 shrink-0 accent-brand"
                    />
                    <img
                      src={listing.image}
                      alt={listing.imageAlt}
                      className="h-16 w-16 shrink-0 rounded object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-title text-title-sm text-content">
                        {listing.title}
                      </p>
                      <p className="font-body text-body-sm text-muted">
                        {listing.location} · {listing.area}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-title text-title-sm tabular-nums text-content">
                        {listing.price}
                      </p>
                      <span className="rounded-full bg-success-container px-2 py-0.5 font-label text-label-sm text-on-success-container">
                        {listing.status}
                      </span>
                    </div>
                  </label>
                )
              })}
            </div>
          </section>

          <section className={SECTION} aria-labelledby="featured-select-boost-heading">
            <h2
              id="featured-select-boost-heading"
              className="font-headline text-headline-sm text-content"
            >
              2. Choose Featured Boost Duration
            </h2>
            <div id="boostOptions" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {FEATURED_BOOSTS.map((boost) => {
                const selected = boost.id === selectedBoost.id
                return (
                  <label
                    key={boost.id}
                    className={cx(
                      'flex cursor-pointer flex-col justify-between gap-3 rounded-md p-4 transition-colors duration-state-change',
                      selected
                        ? 'border-2 border-brand bg-surface-low'
                        : 'border border-border bg-surface-lowest hover:bg-surface-low',
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-title text-title-sm text-content">{boost.name}</span>
                      <input
                        type="radio"
                        name="boost"
                        value={boost.name}
                        checked={selected}
                        onChange={() => setSelectedBoostId(boost.id)}
                        className="h-4 w-4 shrink-0 accent-brand"
                      />
                    </div>
                    <p className="font-body text-body-sm text-muted">{boost.description}</p>
                    <p className="font-headline text-title-lg tabular-nums text-content">
                      {boost.priceLabel}
                    </p>
                  </label>
                )
              })}
            </div>
          </section>
        </div>

        <aside className="space-y-6 rounded-lg border border-border bg-surface-lowest p-6 lg:sticky lg:top-8">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <h2 className="font-headline text-title-lg text-content">Order Summary</h2>
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-label text-label-sm text-on-brand-soft">
              Illustrative
            </span>
          </div>

          <div className="space-y-3 font-body text-body-md">
            <div>
              <p className={OVERLINE}>Selected Property</p>
              <p id="summaryProp" className="mt-1 font-title text-title-sm text-content">
                {selectedListing.summary}
              </p>
            </div>
            <div>
              <p className={OVERLINE}>Boost Package</p>
              <p id="summaryPkg" className="mt-1 font-title text-title-sm text-content">
                {selectedBoost.name}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border pt-4 font-body text-body-md">
            <div className="flex justify-between gap-3">
              <span className="text-muted">Base Boost Fee</span>
              <span id="summaryBase" className="font-medium tabular-nums text-content">
                {formatFeaturedINR(selectedBoost.price)}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">GST (18%)</span>
              <span id="summaryGst" className="font-medium tabular-nums text-content">
                {formatFeaturedINR(gst)}
              </span>
            </div>
            <div className="flex justify-between gap-3 border-t border-border pt-3 font-title text-title-md">
              <span className="text-content">Total Payable</span>
              <span
                id="summaryTotal"
                className="font-headline tabular-nums text-brand"
              >
                {formatFeaturedINR(total)}
              </span>
            </div>
          </div>

          <button
            id="purchaseBtn"
            type="button"
            title={FEATURED_PURCHASE_TITLE}
            onClick={() => setToastKey((key) => key + 1)}
            className="w-full rounded bg-brand px-4 py-3 font-label text-label-lg font-semibold text-on-brand transition-colors duration-state-change hover:bg-brand-hover"
          >
            Activate Featured Boost
          </button>
          <p className="text-center font-body text-body-sm text-muted">{FEATURED_CREDIT_NOTE}</p>
        </aside>
      </div>

      {toastKey > 0 ? (
        <div
          id="boostToast"
          role="status"
          aria-live="polite"
          title="Demo only — no listing was promoted and no payment was processed"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-md bg-sidebar-inverse px-4 py-3 font-body text-body-md text-on-sidebar-inverse shadow-lg"
        >
          <span
            className="material-symbols-outlined text-[20px] text-brand"
            aria-hidden="true"
          >
            rocket_launch
          </span>
          <span id="boostToastText">{FEATURED_TOAST}</span>
        </div>
      ) : null}
    </div>
  )
}
