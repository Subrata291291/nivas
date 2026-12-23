import { Fragment } from 'react'
import { PROPERTY_IMAGES } from '../../data/images'
import { PropertySearch } from './PropertySearch'

const STATS = [
  { value: '14,800+', label: 'Verified active listings' },
  { value: '1,250+', label: 'Accredited brokers' },
  { value: '100%', label: 'Contact-gated privacy' },
] as const

export function HeroSection() {
  return (
    <section className="border-b border-border bg-surface-lowest">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-6">
            <div className="inline-flex items-center gap-2 self-start rounded-full bg-success-container px-3 py-1 text-on-success-container">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                verified_user
              </span>
              <span className="font-label text-label-md">
                RERA-checked listings · Privacy-protected inquiries
              </span>
            </div>

            <h1 className="font-display text-display-lg-mobile text-balance text-content lg:text-display-lg">
              Discover verified homes and commercial spaces across India
            </h1>

            <p className="max-w-prose text-pretty font-body text-body-lg text-muted">
              Connect directly with vetted property owners and RERA-registered brokers across
              Mumbai, Bengaluru, Delhi NCR, and Pune—without spam calls or exposed personal
              details.
            </p>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              {STATS.map((stat, index) => (
                <Fragment key={stat.label}>
                  {index > 0 ? (
                    <div className="h-8 w-px bg-border" aria-hidden="true" />
                  ) : null}
                  <div className="flex flex-col">
                    <span className="font-headline text-headline-sm text-content tabular-nums">
                      {stat.value}
                    </span>
                    <span className="text-body-sm text-muted">{stat.label}</span>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[16/10] overflow-hidden rounded-lg border border-border shadow-ambient">
              <img
                src={PROPERTY_IMAGES.heroApartment}
                alt="Sunlit modern Indian apartment living room with teak wood and greenery"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        <PropertySearch />
      </div>
    </section>
  )
}
