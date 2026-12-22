import { useState } from 'react'
import type { PropertyDetailImage } from '../../data/propertyDetail'
import { cx } from '../../lib/cx'

type PropertyDetailGalleryProps = {
  gallery: readonly PropertyDetailImage[]
  featured: boolean
  reraVerified: boolean
  variant?: 'desktop' | 'mobile'
  mobileAlts?: readonly string[]
}

export function PropertyDetailGallery({
  gallery,
  featured,
  reraVerified,
  variant = 'desktop',
  mobileAlts,
}: PropertyDetailGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const selected = gallery[selectedIndex] ?? gallery[0]

  if (!selected) return null

  if (variant === 'mobile') {
    return (
      <section
        aria-label="Property gallery"
        className="border-b border-border bg-surface-lowest pb-3"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-surface-container">
          <img
            src={selected.src}
            alt={selected.mainAlt ?? mobileAlts?.[selectedIndex] ?? selected.alt}
            className="h-full w-full object-cover"
          />

          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            {featured ? (
              <span className="rounded-full bg-brand-soft px-2.5 py-1 font-label text-label-md text-on-brand-soft">
                Featured
              </span>
            ) : null}
            {reraVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-1 font-label text-label-md text-on-success-container">
                <span className="material-symbols-outlined text-body-sm!" aria-hidden="true">
                  verified
                </span>
                <span>RERA</span>
              </span>
            ) : null}
          </div>

          <span className="absolute bottom-3 right-3 rounded-full bg-surface-lowest/95 px-2.5 py-1 font-label text-label-md text-content tabular-nums">
            {selectedIndex + 1} / {gallery.length}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2 px-4 pt-3">
          {gallery.map((image, index) => {
            const isSelected = index === selectedIndex
            return (
              <button
                key={`${image.src}-${image.alt}-${index}`}
                type="button"
                aria-label={`Show ${mobileAlts?.[index] ?? image.alt}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedIndex(index)}
                className={cx(
                  'aspect-[4/3] overflow-hidden rounded',
                  isSelected ? 'border-2 border-brand' : 'border border-border',
                )}
              >
                <img
                  src={image.src}
                  alt={mobileAlts?.[index] ?? image.alt}
                  className="h-full w-full object-cover"
                />
              </button>
            )
          })}
        </div>
      </section>
    )
  }

  return (
    <section
      aria-label="Property gallery"
      className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-border bg-surface-container lg:col-span-9">
        <img
          src={selected.src}
          alt={selected.mainAlt ?? selected.alt}
          className="h-full w-full object-cover"
        />

        <div className="absolute left-4 top-4 flex items-center gap-2">
          {featured ? (
            <span className="inline-flex items-center rounded-full bg-brand-soft px-3 py-1 font-label text-label-md text-on-brand-soft">
              Featured Listing
            </span>
          ) : null}
          {reraVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-3 py-1 font-label text-label-md text-on-success-container">
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                verified
              </span>
              <span>RERA Verified</span>
            </span>
          ) : null}
        </div>

        <span className="absolute bottom-4 right-4 rounded-full border border-border bg-surface-lowest/95 px-3 py-1 font-label text-label-md text-content tabular-nums">
          {selectedIndex + 1} / {gallery.length}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-3 lg:col-span-3 lg:grid-cols-1">
        {gallery.map((image, index) => {
          const isSelected = index === selectedIndex
          return (
            <button
              key={`${image.src}-${image.alt}-${index}`}
              type="button"
              aria-label={`Show ${image.alt}`}
              aria-pressed={isSelected}
              onClick={() => setSelectedIndex(index)}
              className={cx(
                'aspect-[4/3] overflow-hidden rounded-md bg-surface-container transition-colors duration-state-change',
                isSelected
                  ? 'border-2 border-brand'
                  : 'border border-border hover:border-brand',
              )}
            >
              <img src={image.src} alt={image.alt} className="h-full w-full object-cover" />
            </button>
          )
        })}
      </div>
    </section>
  )
}
