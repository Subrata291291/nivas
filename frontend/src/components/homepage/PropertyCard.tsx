import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { PropertyCardData } from '../../data/homepage'
import { cx } from '../../lib/cx'

type ResultsProperty = PropertyCardData & {
  propertyType: string
  bhk: number
  priceValue: number
  area: number
  description: string
  mobileDescription?: string
  mobileImageAlt?: string
}

type PropertyCardProps = {
  property: PropertyCardData | ResultsProperty
  variant?: 'default' | 'results' | 'results-mobile'
  onRequestContact?: (propertyTitle: string) => void
}

export function PropertyCard({
  property,
  variant = 'default',
  onRequestContact,
}: PropertyCardProps) {
  const [saved, setSaved] = useState(false)
  const isMobileResults = variant === 'results-mobile'
  const isResults = variant === 'results' || isMobileResults
  const resultsProperty = property as ResultsProperty

  return (
    <article
      data-type={isResults ? resultsProperty.propertyType : undefined}
      data-bhk={isResults ? resultsProperty.bhk : undefined}
      data-price={isResults ? resultsProperty.priceValue : undefined}
      data-area={isResults ? resultsProperty.area : undefined}
      className={cx(
        'flex h-full flex-col overflow-hidden rounded-md border border-border bg-card',
        isMobileResults
          ? 'shadow-sm'
          : 'shadow-ambient transition-shadow duration-state-change hover:shadow-ambient-hover',
      )}
    >
      <div
        className={
          isResults
            ? 'relative aspect-[16/10] overflow-hidden bg-surface-container'
            : 'relative aspect-[4/3] overflow-hidden bg-surface-container'
        }
      >
        <img
          src={property.image}
          alt={isMobileResults ? resultsProperty.mobileImageAlt ?? property.imageAlt : property.imageAlt}
          className="h-full w-full object-cover"
        />

        <div
          className={cx(
            'absolute left-3 top-3 flex items-center',
            isMobileResults ? 'gap-1.5' : 'gap-2',
          )}
        >
          {property.featured ? (
            <span className="inline-flex items-center rounded-full bg-brand-soft px-2.5 py-1 font-label text-label-md text-on-brand-soft">
              Featured
            </span>
          ) : null}
          {property.rera ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-1 font-label text-label-md text-on-success-container">
              <span
                className={cx(
                  'material-symbols-outlined',
                  isMobileResults ? 'text-body-sm!' : 'text-body-sm',
                )}
                aria-hidden="true"
              >
                verified
              </span>
              <span>RERA</span>
            </span>
          ) : null}
          {property.badge && !isResults ? (
            <span className="inline-flex items-center rounded-full bg-surface-lowest/95 px-2.5 py-1 font-label text-label-md text-content">
              {property.badge}
            </span>
          ) : null}
        </div>

        {isResults || property.saveable ? (
          <button
            type="button"
            aria-label={
              isResults
                ? `${saved ? 'Remove' : 'Save'} ${property.title} ${saved ? 'from saved listings' : 'listing'}`
                : `${saved ? 'Remove' : 'Save'} ${property.title} ${saved ? 'from saved listings' : 'listing'}`
            }
            aria-pressed={saved}
            onClick={() => setSaved((current) => !current)}
            className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-lowest/95 text-content transition-colors duration-state-change hover:bg-surface-low"
          >
            <span
              className={cx(
                'material-symbols-outlined',
                isMobileResults ? 'text-title-md!' : 'text-title-md',
                saved ? 'text-brand' : '',
              )}
              style={{ fontVariationSettings: saved ? "'FILL' 1" : "'FILL' 0" }}
              aria-hidden="true"
            >
              {saved ? 'favorite' : 'favorite_border'}
            </span>
          </button>
        ) : null}
      </div>

      {isMobileResults ? (
        <div className="flex flex-1 flex-col gap-2.5 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-sm text-content tabular-nums">
              {property.price}
            </p>
            <span className="font-label text-label-md text-muted">{resultsProperty.propertyType}</span>
          </div>

          <h2 className="font-title text-title-md text-content">{property.title}</h2>

          <p className="flex items-center gap-1 text-body-sm text-muted">
            <span
              className={cx(
                'material-symbols-outlined text-outline',
                isMobileResults ? 'text-body-md!' : 'text-body-md',
              )}
              aria-hidden="true"
            >
              location_on
            </span>
            <span>{property.location}</span>
          </p>

          <p className="text-body-sm text-muted">
            {resultsProperty.mobileDescription ?? resultsProperty.description}
          </p>

          <div className="mt-1 flex items-center justify-between gap-3 border-t border-border pt-3">
            <span className="text-body-sm text-muted tabular-nums">{property.specs}</span>
            <Link
              to={`/m/properties/${property.id}`}
              aria-label={`View details for ${property.title}`}
              className="rounded bg-brand px-3.5 py-1.5 font-label text-label-md text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
            >
              View details
            </Link>
          </div>
        </div>
      ) : isResults ? (
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-sm text-content tabular-nums">
              {property.price}
            </p>
            <span className="font-label text-label-md text-muted">{resultsProperty.propertyType}</span>
          </div>

          <h2 className="font-title text-title-md text-content">{property.title}</h2>

          <p className="flex items-center gap-1 text-body-sm text-muted">
            <span className="material-symbols-outlined text-body-md text-outline" aria-hidden="true">
              location_on
            </span>
            <span>{property.location}</span>
          </p>

          <p className="text-pretty text-body-md text-muted">{resultsProperty.description}</p>

          <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3">
            <span className="text-body-sm text-muted tabular-nums">{property.specs}</span>
            <Link
              to={`/properties/${property.id}`}
              aria-label={`View details for ${property.title}`}
              className="inline-flex items-center gap-1.5 rounded bg-brand px-3.5 py-1.5 font-label text-label-md text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
            >
              <span>View details</span>
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-sm text-content tabular-nums">
              {property.price}
              {property.priceSuffix ? (
                <span className="font-body text-body-sm text-muted">{property.priceSuffix}</span>
              ) : null}
            </p>
            <span
              className={cx(
                'font-label text-label-md',
                property.intentTone === 'highlight' ? 'text-highlight' : 'text-brand',
              )}
            >
              {property.intent}
            </span>
          </div>

          <h3 className="font-title text-title-md text-content">{property.title}</h3>

          <p className="flex items-center gap-1 text-body-sm text-muted">
            <span className="material-symbols-outlined text-body-md text-outline" aria-hidden="true">
              location_on
            </span>
            <span>{property.location}</span>
          </p>

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
            <span className="text-body-sm text-muted tabular-nums">{property.specs}</span>
            <button
              type="button"
              aria-label={`Request contact for ${property.title}`}
              onClick={() => onRequestContact?.(property.title)}
              className="font-label text-label-md text-brand hover:underline"
            >
              Request contact
            </button>
          </div>
        </div>
      )}
    </article>
  )
}
