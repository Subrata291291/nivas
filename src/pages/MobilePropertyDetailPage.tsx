import { useCallback, useEffect, useMemo, useState } from 'react'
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

const MOBILE_SPEC_ORDER = ['Carpet Area', 'Configuration', 'Floor & Facing', 'Possession']

function MobilePropertyDetailNotFound() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-surface text-content">
      <header className="sticky top-0 z-30 border-b border-border bg-surface-lowest px-4 py-3">
        <Link
          to="/m/properties"
          className="inline-flex items-center gap-1.5 font-label text-label-lg text-content"
        >
          <span className="material-symbols-outlined text-title-md!" aria-hidden="true">
            arrow_back
          </span>
          <span>Results</span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <Card elevated className="flex w-full flex-col items-center gap-4 p-6 text-center">
          <span className="material-symbols-outlined text-title-lg text-brand" aria-hidden="true">
            explore_off
          </span>
          <h1 className="font-headline text-headline-lg-mobile text-content">Property not found</h1>
          <p className="text-body-md text-muted">
            This property ID is not part of the mock listing set. Browse verified listings instead.
          </p>
          <Link to="/m/properties">
            <Button icon="arrow_back">Back to results</Button>
          </Link>
        </Card>
      </main>
    </div>
  )
}

export function MobilePropertyDetailPage() {
  const { propertyId } = useParams()
  const detail = useMemo(() => getPropertyDetail(propertyId), [propertyId])
  const [savedPropertyId, setSavedPropertyId] = useState<string | null>(null)
  const [shareState, setShareState] = useState<{
    propertyId: string
    status: 'copied' | 'unavailable'
  } | null>(null)
  const [sheetPropertyId, setSheetPropertyId] = useState<string | null>(null)
  const closeSheet = useCallback(() => setSheetPropertyId(null), [])

  useEffect(() => {
    const previousTitle = document.title
    document.title = detail
      ? `${detail.title} (Mobile) — Nivas`
      : 'Property not found (Mobile) — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [detail])

  if (!detail) return <MobilePropertyDetailNotFound />

  const saved = savedPropertyId === detail.id
  const shareStatus =
    shareState?.propertyId === detail.id ? shareState.status : 'idle'
  const sheetOpen = sheetPropertyId === detail.id
  const mobileSpecs = [...detail.keySpecs].sort(
    (first, second) =>
      MOBILE_SPEC_ORDER.indexOf(first.label) - MOBILE_SPEC_ORDER.indexOf(second.label),
  )
  const similarProperty = detail.similarPropertyIds
    .flatMap((id) => {
      const property = SEARCH_RESULT_PROPERTIES.find((item) => item.id === id)
      return property ? [property] : []
    })
    .at(0)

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
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-surface pb-24 text-content">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-surface-lowest px-4 py-3">
        <Link
          to="/m/properties"
          aria-label="Back to results"
          className="inline-flex items-center gap-1.5 font-label text-label-lg text-content"
        >
          <span className="material-symbols-outlined text-title-md!" aria-hidden="true">
            arrow_back
          </span>
          <span>Results</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Save property"
            aria-pressed={saved}
            onClick={() =>
              setSavedPropertyId((current) => (current === detail.id ? null : detail.id))
            }
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-content transition-colors duration-state-change hover:bg-surface-low"
          >
            <span
              className={cx(
                'material-symbols-outlined text-title-md!',
                saved ? 'text-brand' : 'text-content',
              )}
              style={{ fontVariationSettings: saved ? "'FILL' 1" : "'FILL' 0" }}
              aria-hidden="true"
            >
              {saved ? 'favorite' : 'favorite_border'}
            </span>
          </button>
          <button
            type="button"
            aria-label={
              shareStatus === 'copied'
                ? 'Link copied'
                : shareStatus === 'unavailable'
                  ? 'Copy unavailable'
                  : 'Share property'
            }
            onClick={handleShare}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-content transition-colors duration-state-change hover:bg-surface-low"
          >
            <span className="material-symbols-outlined text-title-md!" aria-hidden="true">
              share
            </span>
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-5">
        <PropertyDetailGallery
          key={detail.id}
          variant="mobile"
          gallery={detail.gallery}
          featured={detail.featured}
          reraVerified={detail.reraVerified}
          mobileAlts={detail.mobileGalleryAlts}
        />

        <div className="flex flex-col gap-5 px-4">
          <section className="flex flex-col gap-3 rounded-md border border-border bg-surface-lowest p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md uppercase text-brand">
                {detail.category}
              </span>
              {detail.reraId ? (
                <span className="font-mono text-mono-sm text-muted tabular-nums">
                  {detail.reraId}
                </span>
              ) : null}
            </div>

            <h1 className="font-headline text-headline-lg-mobile text-content">{detail.title}</h1>

            <p className="flex items-center gap-1 text-body-sm text-muted">
              <span className="material-symbols-outlined text-body-md! text-brand" aria-hidden="true">
                location_on
              </span>
              <span>{detail.mobileLocation ?? detail.location}</span>
            </p>

            <div className="grid grid-cols-2 gap-3 border-t border-border pt-3">
              {mobileSpecs.map((spec) => (
                <div key={spec.label}>
                  <span className="text-label-md text-muted">{spec.label}</span>
                  <p
                    className={cx(
                      'font-title text-title-sm tabular-nums',
                      spec.highlight ? 'text-brand' : 'text-content',
                    )}
                  >
                    {spec.value}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-2 rounded-md border border-border bg-surface-lowest p-4">
            <h2 className="font-headline text-headline-sm text-content">About this residence</h2>
            <p className="text-body-md text-muted">
              {detail.mobileDescription ?? detail.description[0]}
            </p>
          </section>

          <section className="flex flex-col gap-3 rounded-md border border-border bg-surface-lowest p-4">
            <h2 className="font-headline text-headline-sm text-content">Amenities &amp; features</h2>
            <div className="flex flex-wrap gap-2">
              {(detail.mobileAmenityLabels ?? detail.features).map((label) => (
                <span
                  key={label}
                  className="rounded-full border border-border bg-surface-low px-3 py-1.5 font-label text-label-md text-content"
                >
                  {label}
                </span>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-md border border-border bg-surface-lowest p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-sm text-content">Approximate location</h2>
              <span className="rounded-full bg-surface-low px-2.5 py-1 font-label text-label-md text-muted">
                500m radius
              </span>
            </div>

            <PropertyLocalityMap
              variant="mobile"
              label={detail.mobileMapLabel ?? detail.map.label}
              zone={detail.map.zone}
              landmark={detail.map.landmark}
              road={detail.map.road}
            />

            <p className="text-body-sm text-muted">
              {detail.mobileLocalityNote ?? detail.localityNote}
            </p>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="font-headline text-headline-sm text-content">Similar properties</h2>
            {similarProperty ? (
              <SimilarPropertyCard property={similarProperty} variant="mobile" />
            ) : null}
          </section>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-border bg-surface-lowest px-4 py-3 shadow-md">
        <div>
          <p className="font-headline text-headline-sm text-content tabular-nums">
            {detail.price}
          </p>
          <p className="text-body-sm text-muted">Free inquiry · Privacy protected</p>
        </div>
        <button
          type="button"
          onClick={() => setSheetPropertyId(detail.id)}
          className="rounded bg-brand px-5 py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
        >
          Request visit
        </button>
      </div>

      {sheetOpen ? (
        <PropertyDetailContactPanel
          variant="sheet"
          seller={detail.seller}
          propertyTitle={detail.title}
          onClose={closeSheet}
        />
      ) : null}
    </div>
  )
}
