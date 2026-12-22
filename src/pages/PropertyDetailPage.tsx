import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PropertyDetailContactPanel } from '../components/propertyDetail/PropertyDetailContactPanel'
import { PropertyDetailGallery } from '../components/propertyDetail/PropertyDetailGallery'
import { PropertyLocalityMap } from '../components/propertyDetail/PropertyLocalityMap'
import { SimilarPropertyCard } from '../components/propertyDetail/SimilarPropertyCard'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { getPropertyDetail } from '../data/propertyDetail'
import { SEARCH_RESULT_PROPERTIES } from '../data/propertySearchResults'
import { cx } from '../lib/cx'

function PropertyDetailNotFound() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <Card elevated className="mx-auto flex max-w-xl flex-col items-center gap-4 p-8 text-center">
        <span className="material-symbols-outlined text-title-lg text-brand" aria-hidden="true">
          explore_off
        </span>
        <h1 className="font-headline text-headline-lg-mobile text-content lg:text-headline-lg">
          Property not found
        </h1>
        <p className="max-w-prose text-body-md text-muted">
          This property ID is not part of the mock listing set. Browse verified listings to choose a
          property.
        </p>
        <Link to="/properties">
          <Button icon="arrow_back">Back to listings</Button>
        </Link>
      </Card>
    </div>
  )
}

export function PropertyDetailPage() {
  const { propertyId } = useParams()
  const detail = useMemo(() => getPropertyDetail(propertyId), [propertyId])
  const [savedPropertyId, setSavedPropertyId] = useState<string | null>(null)
  const [shareState, setShareState] = useState<{
    propertyId: string
    status: 'copied' | 'unavailable'
  } | null>(null)

  useEffect(() => {
    if (!detail) return
    const previousTitle = document.title
    document.title = `${detail.title} — Nivas`
    return () => {
      document.title = previousTitle
    }
  }, [detail])

  if (!detail) return <PropertyDetailNotFound />

  const saved = savedPropertyId === detail.id
  const shareStatus =
    shareState?.propertyId === detail.id ? shareState.status : 'idle'
  const [locality = 'Bandra West', rawCity = 'Mumbai'] = detail.location.split(',')
  const city = rawCity.split(' · ')[0]
  const similarProperties = detail.similarPropertyIds.flatMap((id) => {
    const property = SEARCH_RESULT_PROPERTIES.find((item) => item.id === id)
    return property ? [property] : []
  })

  const handleShare = async () => {
    const setStatus = (status: 'copied' | 'unavailable') =>
      setShareState({ propertyId: detail.id, status })

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href)
        setStatus('copied')
      } else {
        setStatus('unavailable')
      }
    } catch {
      setStatus('unavailable')
    }
  }

  return (
    <div className="property-detail mx-auto w-full max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-body-sm text-muted"
        >
          <Link to="/" className="hover:text-content">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/properties" className="hover:text-content">
            {city}
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/properties" className="hover:text-content">
            {locality}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-content">{detail.title}</span>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={saved}
            onClick={() =>
              setSavedPropertyId((current) => (current === detail.id ? null : detail.id))
            }
            className="inline-flex items-center gap-1.5 rounded border border-border bg-surface-lowest px-3.5 py-2 font-label text-label-md text-content transition-colors duration-state-change hover:bg-surface-low"
          >
            <span
              className="material-symbols-outlined text-title-md"
              style={{ fontVariationSettings: saved ? "'FILL' 1" : "'FILL' 0" }}
              aria-hidden="true"
            >
              {saved ? 'favorite' : 'favorite_border'}
            </span>
            <span>{saved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label="Copy link to this property (demo)"
            className="inline-flex items-center gap-1.5 rounded border border-border bg-surface-lowest px-3.5 py-2 font-label text-label-md text-content transition-colors duration-state-change hover:bg-surface-low"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              share
            </span>
            <span aria-live="polite">
              {shareStatus === 'copied'
                ? 'Link copied'
                : shareStatus === 'unavailable'
                  ? 'Copy unavailable'
                  : 'Share'}
            </span>
          </button>
        </div>
      </div>

      <PropertyDetailGallery
        key={detail.id}
        gallery={detail.gallery}
        featured={detail.featured}
        reraVerified={detail.reraVerified}
      />

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-8 lg:col-span-8">
          <section className="flex flex-col gap-4 rounded-md border border-border bg-surface-lowest p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-label text-label-md uppercase tracking-wide text-brand">
                    {detail.category}
                  </span>
                  <span className="text-border" aria-hidden="true">
                    •
                  </span>
                  {detail.reraId ? (
                    <span className="font-mono text-mono-sm text-muted tabular-nums">
                      RERA: {detail.reraId}
                    </span>
                  ) : null}
                </div>

                <h1 className="font-headline text-headline-lg-mobile text-content lg:text-headline-lg">
                  {detail.title}
                </h1>

                <p className="flex items-center gap-1.5 text-body-md text-muted">
                  <span
                    className="material-symbols-outlined text-title-md text-brand"
                    aria-hidden="true"
                  >
                    location_on
                  </span>
                  <span>{detail.location}</span>
                </p>
              </div>

              <div className="text-left lg:text-right">
                <p className="font-display text-display-md-mobile text-content tabular-nums lg:text-display-md">
                  {detail.price}
                </p>
                <p className="text-body-sm text-muted tabular-nums">{detail.priceRate}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4">
              {detail.keySpecs.map((spec) => (
                <div key={spec.label} className="flex flex-col gap-0.5">
                  <span className="font-label text-label-md text-muted">{spec.label}</span>
                  <span
                    className={cx(
                      'font-title text-title-md tabular-nums',
                      spec.highlight ? 'text-brand' : 'text-content',
                    )}
                  >
                    {spec.value}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-md border border-border bg-surface-lowest p-6">
            <h2 className="font-headline text-headline-sm text-content">About this residence</h2>
            {detail.description.map((paragraph, index) => (
              <p
                key={paragraph.slice(0, 40)}
                className={cx(
                  'max-w-prose text-pretty',
                  index === 0 ? 'text-body-lg text-muted' : 'text-body-md text-muted',
                )}
              >
                {paragraph}
              </p>
            ))}
          </section>

          <section className="flex flex-col gap-4 rounded-md border border-border bg-surface-lowest p-6">
            <h2 className="font-headline text-headline-sm text-content">
              Specifications &amp; property features
            </h2>

            <div className="grid grid-cols-1 gap-x-8 gap-y-3 pt-2 sm:grid-cols-2">
              {detail.specifications.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-center justify-between border-b border-border py-2"
                >
                  <span className="text-body-md text-muted">{spec.label}</span>
                  <span className="font-title text-title-sm text-content tabular-nums">
                    {spec.value}
                  </span>
                </div>
              ))}
            </div>

            {detail.features.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-2">
                {detail.features.map((feature) => (
                  <span
                    key={feature}
                    className="rounded-full border border-border bg-surface-low px-3 py-1.5 font-label text-label-md text-content"
                  >
                    {feature}
                  </span>
                ))}
              </div>
            ) : null}
          </section>

          {detail.amenities.length > 0 ? (
            <section className="flex flex-col gap-4 rounded-md border border-border bg-surface-lowest p-6">
              <h2 className="font-headline text-headline-sm text-content">Building amenities</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {detail.amenities.map((amenity) => (
                  <div
                    key={amenity.label}
                    className="flex items-center gap-3 rounded bg-surface-low p-3"
                  >
                    <span
                      className="material-symbols-outlined text-title-lg text-brand"
                      aria-hidden="true"
                    >
                      {amenity.icon}
                    </span>
                    <span className="text-body-md text-content">{amenity.label}</span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="flex flex-col gap-5 rounded-md border border-border bg-surface-lowest p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-sm text-content">
                  Approximate locality &amp; nearby facilities
                </h2>
                <p className="mt-0.5 text-body-sm text-muted">{detail.localityNote}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-low px-3 py-1 font-label text-label-md text-muted">
                <span className="material-symbols-outlined text-body-md text-brand" aria-hidden="true">
                  lock
                </span>
                <span>500m privacy radius</span>
              </span>
            </div>

            <PropertyLocalityMap {...detail.map} />

            {detail.nearby.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {detail.nearby.map((place) => (
                  <div
                    key={place.title}
                    className="flex items-center justify-between gap-3 rounded border border-border p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="material-symbols-outlined text-title-lg text-brand"
                        aria-hidden="true"
                      >
                        {place.icon}
                      </span>
                      <div>
                        <p className="font-title text-title-sm text-content">{place.title}</p>
                        <p className="text-body-sm text-muted">{place.description}</p>
                      </div>
                    </div>
                    <span className="font-label text-label-md text-content tabular-nums">
                      {place.distance}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        </div>

        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <PropertyDetailContactPanel seller={detail.seller} propertyTitle={detail.title} />
        </aside>
      </div>

      <section className="mt-14 border-t border-border pt-10">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-md text-content">Similar properties nearby</h2>
            <p className="mt-0.5 text-body-md text-muted">
              Verified 3 &amp; 4 BHK residences in comparable localities.
            </p>
          </div>
          <Link to="/properties" className="font-label text-label-lg text-brand hover:underline">
            View all listings
          </Link>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {similarProperties.map((property) => (
            <SimilarPropertyCard key={property.id} property={property} />
          ))}
        </div>
      </section>
    </div>
  )
}
