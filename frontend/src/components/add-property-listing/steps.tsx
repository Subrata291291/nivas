import { useRef, useState } from 'react'
import type { DragEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '../ui/Card'
import { cx } from '../../lib/cx'
import {
  AMENITIES,
  BATHROOM_OPTIONS,
  BEDROOM_OPTIONS,
  COUNTRY_OPTIONS,
  FEATURES,
  FIELD_IDS,
  LISTING_MODES,
  PROPERTY_AGE_OPTIONS,
  PROPERTY_TYPES,
  formatCarpetArea,
  formatCompactInr,
  formatFloorForPreview,
  parseInrAmount,
} from './model'
import type {
  FormErrors,
  ListingDraft,
  ListingPhoto,
  StepNumber,
  UpdateField,
} from './model'

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3.5 py-2.5 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'
const SELECT_CLASS = `${INPUT_CLASS} cursor-pointer`
const ERROR_INPUT_CLASS = 'border-error focus:border-error focus:ring-error'
const FOCUS_CLASS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'

type StepProps = {
  draft: ListingDraft
  errors: FormErrors
  updateField: UpdateField
}

type StepCardProps = {
  id: string
  step: StepNumber
  title: string
  description?: string
  children: ReactNode
}

function describedBy(...ids: Array<string | false | null | undefined>): string | undefined {
  const value = ids.filter(Boolean).join(' ')
  return value || undefined
}

function errorId(id: string): string {
  return `${id}-error`
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="text-body-sm text-error">
      {message}
    </p>
  )
}

function StepCard({ id, step, title, description, children }: StepCardProps) {
  const Heading = step === 1 ? 'h1' : 'h2'

  return (
    <Card id={id} className="flex flex-col gap-6 rounded-lg! p-6 sm:p-8">
      <div>
        <span className="font-label text-label-md uppercase text-brand">Step {step} of 6</span>
        <Heading className="mt-1 font-headline text-headline-md text-content">{title}</Heading>
        {description ? <p className="mt-0.5 text-body-md text-muted">{description}</p> : null}
      </div>
      {children}
    </Card>
  )
}

export function BasicInfoStep({ draft, errors, updateField }: StepProps) {
  const price = parseInrAmount(draft.askingPrice)
  const listingForId = FIELD_IDS.listingFor

  return (
    <StepCard
      id="step-panel-1"
      step={1}
      title="Basic information"
      description="Set the headline, category, transaction mode, and asking price."
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.title}>
          <span className="font-label text-label-md text-content">Property title</span>
          <input
            id={FIELD_IDS.title}
            type="text"
            required
            value={draft.title}
            placeholder="e.g., 3 BHK Sunlit Residence near Pali Hill"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={describedBy(errors.title && errorId(FIELD_IDS.title))}
            onChange={(event) => updateField('title', event.target.value)}
            className={cx(INPUT_CLASS, errors.title && ERROR_INPUT_CLASS)}
          />
          <FieldError id={errorId(FIELD_IDS.title)} message={errors.title} />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.propertyType}>
            <span className="font-label text-label-md text-content">Property type</span>
            <select
              id={FIELD_IDS.propertyType}
              required
              value={draft.propertyType}
              aria-invalid={Boolean(errors.propertyType)}
              aria-describedby={describedBy(errors.propertyType && errorId(FIELD_IDS.propertyType))}
              onChange={(event) => updateField('propertyType', event.target.value as ListingDraft['propertyType'])}
              className={cx(SELECT_CLASS, errors.propertyType && ERROR_INPUT_CLASS)}
            >
              <option value="" disabled>
                Select property type
              </option>
              {PROPERTY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <FieldError id={errorId(FIELD_IDS.propertyType)} message={errors.propertyType} />
          </label>

          <fieldset
            id={listingForId}
            tabIndex={-1}
            aria-invalid={Boolean(errors.listingFor)}
            aria-describedby={describedBy(errors.listingFor && errorId(listingForId))}
            className="m-0 flex flex-col gap-1.5 border-0 p-0 focus:outline-none"
          >
            <legend className="font-label text-label-md text-content">Listing for</legend>
            <div className="grid grid-cols-2 rounded border border-border bg-surface-low p-1">
              {LISTING_MODES.map((mode) => {
                const selected = draft.listingFor === mode
                return (
                  <label
                    key={mode}
                    className={cx(
                      'cursor-pointer rounded py-1.5 text-center font-label text-label-md transition-colors duration-state-change',
                      FOCUS_CLASS,
                      selected ? 'bg-brand text-on-brand' : 'text-muted hover:text-content',
                    )}
                  >
                    <input
                      type="radio"
                      name="add-property-listing-for"
                      value={mode}
                      checked={selected}
                      className="sr-only"
                      onChange={() => updateField('listingFor', mode)}
                    />
                    {mode}
                  </label>
                )
              })}
            </div>
            <FieldError id={errorId(listingForId)} message={errors.listingFor} />
          </fieldset>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.askingPrice}>
            <span className="font-label text-label-md text-content">Asking price (INR ₹)</span>
            <input
              id={FIELD_IDS.askingPrice}
              type="text"
              inputMode="decimal"
              required
              value={draft.askingPrice}
              aria-invalid={Boolean(errors.askingPrice)}
              aria-describedby={describedBy(
                'add-property-price-help',
                errors.askingPrice && errorId(FIELD_IDS.askingPrice),
              )}
              onChange={(event) => updateField('askingPrice', event.target.value)}
              className={cx(INPUT_CLASS, 'tabular-nums', errors.askingPrice && ERROR_INPUT_CLASS)}
            />
            <span id="add-property-price-help" className="text-body-sm text-muted">
              {price === null
                ? 'Enter an amount to see its public formatting.'
                : `Formatted publicly as ${formatCompactInr(price)}`}
            </span>
            <FieldError id={errorId(FIELD_IDS.askingPrice)} message={errors.askingPrice} />
          </label>

          <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.reraId}>
            <span className="font-label text-label-md text-content">RERA Registration ID</span>
            <input
              id={FIELD_IDS.reraId}
              type="text"
              required
              value={draft.reraId}
              aria-invalid={Boolean(errors.reraId)}
              aria-describedby={describedBy(errors.reraId && errorId(FIELD_IDS.reraId))}
              onChange={(event) => updateField('reraId', event.target.value)}
              className={cx(INPUT_CLASS, 'font-mono', errors.reraId && ERROR_INPUT_CLASS)}
            />
            <FieldError id={errorId(FIELD_IDS.reraId)} message={errors.reraId} />
          </label>
        </div>
      </div>
    </StepCard>
  )
}

type DetailsStepProps = StepProps & {
  toggleAmenity: (amenity: string) => void
}

export function DetailsStep({ draft, errors, updateField, toggleAmenity }: DetailsStepProps) {
  return (
    <StepCard id="step-panel-2" step={2} title="Property details & amenities">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.bedrooms}>
          <span className="font-label text-label-md text-content">Bedrooms</span>
          <select
            id={FIELD_IDS.bedrooms}
            required
            value={draft.bedrooms}
            aria-invalid={Boolean(errors.bedrooms)}
            aria-describedby={describedBy(errors.bedrooms && errorId(FIELD_IDS.bedrooms))}
            onChange={(event) => updateField('bedrooms', event.target.value as ListingDraft['bedrooms'])}
            className={cx(SELECT_CLASS, errors.bedrooms && ERROR_INPUT_CLASS)}
          >
            <option value="" disabled>
              Select
            </option>
            {BEDROOM_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <FieldError id={errorId(FIELD_IDS.bedrooms)} message={errors.bedrooms} />
        </label>

        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.bathrooms}>
          <span className="font-label text-label-md text-content">Bathrooms</span>
          <select
            id={FIELD_IDS.bathrooms}
            required
            value={draft.bathrooms}
            aria-invalid={Boolean(errors.bathrooms)}
            aria-describedby={describedBy(errors.bathrooms && errorId(FIELD_IDS.bathrooms))}
            onChange={(event) => updateField('bathrooms', event.target.value as ListingDraft['bathrooms'])}
            className={cx(SELECT_CLASS, errors.bathrooms && ERROR_INPUT_CLASS)}
          >
            <option value="" disabled>
              Select
            </option>
            {BATHROOM_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <FieldError id={errorId(FIELD_IDS.bathrooms)} message={errors.bathrooms} />
        </label>

        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.carpetArea}>
          <span className="font-label text-label-md text-content">Carpet area (sq. ft.)</span>
          <input
            id={FIELD_IDS.carpetArea}
            type="number"
            min="1"
            required
            value={draft.carpetArea}
            aria-invalid={Boolean(errors.carpetArea)}
            aria-describedby={describedBy(errors.carpetArea && errorId(FIELD_IDS.carpetArea))}
            onChange={(event) => updateField('carpetArea', event.target.value)}
            className={cx(INPUT_CLASS, 'tabular-nums', errors.carpetArea && ERROR_INPUT_CLASS)}
          />
          <FieldError id={errorId(FIELD_IDS.carpetArea)} message={errors.carpetArea} />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.floor}>
          <span className="font-label text-label-md text-content">Floor</span>
          <input
            id={FIELD_IDS.floor}
            type="text"
            required
            value={draft.floor}
            aria-invalid={Boolean(errors.floor)}
            aria-describedby={describedBy(errors.floor && errorId(FIELD_IDS.floor))}
            onChange={(event) => updateField('floor', event.target.value)}
            className={cx(INPUT_CLASS, errors.floor && ERROR_INPUT_CLASS)}
          />
          <FieldError id={errorId(FIELD_IDS.floor)} message={errors.floor} />
        </label>

        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.propertyAge}>
          <span className="font-label text-label-md text-content">Property age</span>
          <select
            id={FIELD_IDS.propertyAge}
            required
            value={draft.propertyAge}
            aria-invalid={Boolean(errors.propertyAge)}
            aria-describedby={describedBy(errors.propertyAge && errorId(FIELD_IDS.propertyAge))}
            onChange={(event) => updateField('propertyAge', event.target.value as ListingDraft['propertyAge'])}
            className={cx(SELECT_CLASS, errors.propertyAge && ERROR_INPUT_CLASS)}
          >
            <option value="" disabled>
              Select
            </option>
            {PROPERTY_AGE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <FieldError id={errorId(FIELD_IDS.propertyAge)} message={errors.propertyAge} />
        </label>
      </div>

      <fieldset id={FIELD_IDS.amenities} className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="font-label text-label-md text-content">Amenities</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {AMENITIES.map((amenity, index) => (
            <label
              key={amenity}
              htmlFor={`add-property-amenity-${index}`}
              className="flex items-center gap-2 text-body-md text-content"
            >
              <input
                id={`add-property-amenity-${index}`}
                type="checkbox"
                checked={draft.amenities.includes(amenity)}
                onChange={() => toggleAmenity(amenity)}
                className="h-4 w-4 rounded border-outline accent-brand"
              />
              <span>{amenity}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </StepCard>
  )
}

export function LocationStep({ draft, errors, updateField }: StepProps) {
  return (
    <StepCard
      id="step-panel-3"
      step={3}
      title="Location & privacy settings"
      description="Public visitors only see your locality and nearby landmark. Exact addresses remain private."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.country}>
          <span className="font-label text-label-md text-content">Country</span>
          <select
            id={FIELD_IDS.country}
            required
            value={draft.country}
            aria-invalid={Boolean(errors.country)}
            aria-describedby={describedBy(errors.country && errorId(FIELD_IDS.country))}
            onChange={(event) => updateField('country', event.target.value as ListingDraft['country'])}
            className={cx(SELECT_CLASS, errors.country && ERROR_INPUT_CLASS)}
          >
            <option value="" disabled>
              Select
            </option>
            {COUNTRY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <FieldError id={errorId(FIELD_IDS.country)} message={errors.country} />
        </label>

        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.state}>
          <span className="font-label text-label-md text-content">State</span>
          <input
            id={FIELD_IDS.state}
            type="text"
            required
            value={draft.state}
            aria-invalid={Boolean(errors.state)}
            aria-describedby={describedBy(errors.state && errorId(FIELD_IDS.state))}
            onChange={(event) => updateField('state', event.target.value)}
            className={cx(INPUT_CLASS, errors.state && ERROR_INPUT_CLASS)}
          />
          <FieldError id={errorId(FIELD_IDS.state)} message={errors.state} />
        </label>

        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.city}>
          <span className="font-label text-label-md text-content">City</span>
          <input
            id={FIELD_IDS.city}
            type="text"
            required
            value={draft.city}
            aria-invalid={Boolean(errors.city)}
            aria-describedby={describedBy(errors.city && errorId(FIELD_IDS.city))}
            onChange={(event) => updateField('city', event.target.value)}
            className={cx(INPUT_CLASS, errors.city && ERROR_INPUT_CLASS)}
          />
          <FieldError id={errorId(FIELD_IDS.city)} message={errors.city} />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.locality}>
          <span className="font-label text-label-md text-content">Public locality</span>
          <input
            id={FIELD_IDS.locality}
            type="text"
            required
            value={draft.locality}
            aria-invalid={Boolean(errors.locality)}
            aria-describedby={describedBy(errors.locality && errorId(FIELD_IDS.locality))}
            onChange={(event) => updateField('locality', event.target.value)}
            className={cx(INPUT_CLASS, errors.locality && ERROR_INPUT_CLASS)}
          />
          <FieldError id={errorId(FIELD_IDS.locality)} message={errors.locality} />
        </label>

        <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.landmark}>
          <span className="font-label text-label-md text-content">
            Approximate location / nearby landmark
          </span>
          <input
            id={FIELD_IDS.landmark}
            type="text"
            required
            value={draft.landmark}
            aria-invalid={Boolean(errors.landmark)}
            aria-describedby={describedBy(errors.landmark && errorId(FIELD_IDS.landmark))}
            onChange={(event) => updateField('landmark', event.target.value)}
            className={cx(INPUT_CLASS, errors.landmark && ERROR_INPUT_CLASS)}
          />
          <FieldError id={errorId(FIELD_IDS.landmark)} message={errors.landmark} />
        </label>
      </div>

      <div className="flex flex-col gap-2 rounded-md border border-border bg-surface-low p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-label text-label-md text-content">
            <span className="material-symbols-outlined text-title-md text-brand" aria-hidden="true">
              lock
            </span>
            <span>Private exact address (Admin &amp; confirmed visits only)</span>
          </span>
          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-label text-label-md text-on-brand-soft">
            Hidden publicly
          </span>
        </div>
        <label htmlFor={FIELD_IDS.exactAddress} className="sr-only">
          Private exact address
        </label>
        <input
          id={FIELD_IDS.exactAddress}
          type="text"
          required
          value={draft.exactAddress}
          aria-invalid={Boolean(errors.exactAddress)}
          aria-describedby={describedBy(
            'add-property-address-help',
            errors.exactAddress && errorId(FIELD_IDS.exactAddress),
          )}
          onChange={(event) => updateField('exactAddress', event.target.value)}
          className={cx(
            INPUT_CLASS,
            'bg-surface-lowest',
            errors.exactAddress && ERROR_INPUT_CLASS,
          )}
        />
        <span id="add-property-address-help" className="text-body-sm text-muted">
          Never displayed on search results, property detail pages, or public previews.
        </span>
        <FieldError id={errorId(FIELD_IDS.exactAddress)} message={errors.exactAddress} />
      </div>
    </StepCard>
  )
}

type PhotosStepProps = {
  photos: ListingPhoto[]
  error?: string
  message: string | null
  messageIsError: boolean
  onFiles: (files: File[]) => void
  onRemove: (id: string) => void
  onMove: (id: string, direction: 'left' | 'right') => void
}

export function PhotosStep({
  photos,
  error,
  message,
  messageIsError,
  onFiles,
  onRemove,
  onMove,
}: PhotosStepProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [failedPhotoIds, setFailedPhotoIds] = useState<ReadonlySet<string>>(() => new Set())

  function markFailed(id: string) {
    setFailedPhotoIds((current) => new Set(current).add(id))
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    onFiles(Array.from(event.dataTransfer.files))
  }

  return (
    <StepCard
      id="step-panel-4"
      step={4}
      title="Property photos"
      description="Upload high-resolution daylight photographs. Reorder to set the primary cover image."
    >
      <div
        onDragEnter={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cx(
          'flex flex-col items-center gap-2 rounded-md border-2 border-dashed border-border bg-surface-low p-6 text-center transition-colors duration-state-change',
          dragging && 'border-brand bg-brand-soft/30',
        )}
      >
        <span className="material-symbols-outlined text-headline-md text-brand" aria-hidden="true">
          cloud_upload
        </span>
        <p className="font-title text-title-sm text-content">
          Drag and drop property images here, or browse files
        </p>
        <p id="add-property-photo-help" className="text-body-sm text-muted">
          JPG or PNG up to 10 MB each · Recommended 4:3 or 16:10
        </p>
        <input
          ref={fileInputRef}
          id={FIELD_IDS.photos}
          type="file"
          accept="image/jpeg,image/png"
          multiple
          className="sr-only"
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(
            'add-property-photo-help',
            message && 'add-property-photo-message',
            error && errorId(FIELD_IDS.photos),
          )}
          onChange={(event) => {
            onFiles(Array.from(event.target.files ?? []))
            event.target.value = ''
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={cx(
            'mt-2 rounded border border-border bg-surface-lowest px-4 py-2 font-label text-label-md text-content hover:bg-surface-low',
            FOCUS_CLASS,
          )}
        >
          Browse photos
        </button>
      </div>

      {message ? (
        <p
          id="add-property-photo-message"
          role={messageIsError ? 'alert' : 'status'}
          className={cx('text-body-sm', messageIsError ? 'text-error' : 'text-muted')}
        >
          {message}
        </p>
      ) : null}

      <div
        id="add-property-photo-grid"
        aria-label="Selected property photos"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        {photos.length === 0 ? (
          <p className="rounded-md border border-border bg-surface-low p-4 text-body-md text-muted sm:col-span-3">
            No photos selected. Add at least 3 photos to continue.
          </p>
        ) : null}

        {photos.map((photo, index) => (
          <figure
            key={photo.id}
            className="flex flex-col overflow-hidden rounded-md border border-border bg-surface-lowest"
          >
            <div className="relative aspect-[4/3]">
              {failedPhotoIds.has(photo.id) ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-surface-low text-body-sm text-muted">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    image
                  </span>
                  <span>Preview unavailable</span>
                </div>
              ) : (
                <img
                  src={photo.src}
                  alt={photo.alt}
                  className="h-full w-full object-cover"
                  onError={() => markFailed(photo.id)}
                />
              )}
              {index === 0 ? (
                <span className="absolute left-2 top-2 rounded-full bg-brand px-2 py-0.5 font-label text-label-md text-on-brand">
                  Cover
                </span>
              ) : null}
              {photo.uploadStatus ? (
                <span className={cx(
                  'absolute right-2 top-2 rounded-full px-2 py-0.5 font-label text-label-md',
                  photo.uploadStatus === 'uploaded' && 'bg-success-container text-on-success-container',
                  photo.uploadStatus === 'uploading' && 'bg-surface-lowest text-content border border-border',
                  photo.uploadStatus === 'failed' && 'bg-error-container text-on-error-container',
                  photo.uploadStatus === 'local' && 'bg-surface-lowest text-muted border border-border',
                )}>
                  {photo.uploadStatus === 'uploaded' ? 'Uploaded' : photo.uploadStatus === 'uploading' ? 'Uploading…' : photo.uploadStatus === 'failed' ? 'Upload failed' : 'Selected'}
                </span>
              ) : null}
            </div>
            <figcaption className="flex flex-col gap-2 border-t border-border p-2.5">
              {photo.uploadStatus === 'failed' && photo.uploadError ? (
                <p className="text-body-sm text-error" role="alert">{photo.uploadError}</p>
              ) : null}
              <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Move ${photo.alt} left`}
                  disabled={index === 0}
                  onClick={() => onMove(photo.id, 'left')}
                  className={cx(
                    'rounded border border-border px-2 py-1 font-label text-label-md text-content hover:bg-surface-low disabled:opacity-40',
                    FOCUS_CLASS,
                  )}
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label={`Move ${photo.alt} right`}
                  disabled={index === photos.length - 1}
                  onClick={() => onMove(photo.id, 'right')}
                  className={cx(
                    'rounded border border-border px-2 py-1 font-label text-label-md text-content hover:bg-surface-low disabled:opacity-40',
                    FOCUS_CLASS,
                  )}
                >
                  →
                </button>
              </div>
              <button
                type="button"
                onClick={() => onRemove(photo.id)}
                className={cx(
                  'font-label text-label-md text-error hover:underline',
                  FOCUS_CLASS,
                )}
              >
                Remove
              </button>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>

      <FieldError id={errorId(FIELD_IDS.photos)} message={error} />
    </StepCard>
  )
}

type DescriptionStepProps = StepProps & {
  toggleFeature: (feature: string) => void
}

export function DescriptionStep({ draft, errors, updateField, toggleFeature }: DescriptionStepProps) {
  return (
    <StepCard id="step-panel-5" step={5} title="Description & features">
      <label className="flex flex-col gap-1.5" htmlFor={FIELD_IDS.description}>
        <span className="font-label text-label-md text-content">Property description</span>
        <textarea
          id={FIELD_IDS.description}
          rows={5}
          required
          value={draft.description}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={describedBy(errors.description && errorId(FIELD_IDS.description))}
          onChange={(event) => updateField('description', event.target.value)}
          className={cx(INPUT_CLASS, errors.description && ERROR_INPUT_CLASS)}
        />
        <FieldError id={errorId(FIELD_IDS.description)} message={errors.description} />
      </label>

      <fieldset id={FIELD_IDS.features} className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="font-label text-label-md text-content">Additional features</legend>
        <div className="flex flex-wrap gap-2">
          {FEATURES.map((feature) => {
            const selected = draft.features.includes(feature)
            return (
              <button
                key={feature}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleFeature(feature)}
                className={cx(
                  'rounded-full px-3 py-1.5 font-label text-label-md transition-colors duration-state-change',
                  FOCUS_CLASS,
                  selected
                    ? 'bg-brand text-on-brand'
                    : 'border border-border bg-surface-low text-muted hover:text-content',
                )}
              >
                {feature}
              </button>
            )
          })}
        </div>
      </fieldset>
    </StepCard>
  )
}

export type AddPropertySubmissionResult = {
  listingId: number | null
  title: string
}

type ReviewStepProps = {
  draft: ListingDraft
  errors: FormErrors
  updateField: UpdateField
  submission: AddPropertySubmissionResult | null
}

export function ReviewStep({ draft, errors, updateField, submission }: ReviewStepProps) {
  const [previewFailed, setPreviewFailed] = useState(false)
  const coverPhoto = draft.photos[0]
  const price = parseInrAmount(draft.askingPrice)
  const publicPrice = price === null ? 'Price on request' : formatCompactInr(price)
  const area = draft.carpetArea.trim()
    ? `${formatCarpetArea(draft.carpetArea)} sq. ft.`
    : 'Area on request'
  const locationLine = [draft.locality, draft.city].filter(Boolean).join(', ')
  const fullLocationLine = draft.landmark ? `${locationLine} · ${draft.landmark}` : locationLine
  const bathLabel = draft.bathrooms ? `${draft.bathrooms} Baths` : 'Baths on request'

  return (
    <StepCard
      id="step-panel-6"
      step={6}
      title="Review & submit for approval"
      description="Verify how your listing appears publicly. Your exact private address is omitted from the public preview."
    >
      <div className="grid grid-cols-1 items-center gap-5 rounded-md border border-border bg-surface-low p-5 md:grid-cols-12">
        <div className="aspect-[4/3] w-full overflow-hidden rounded md:col-span-5">
          {coverPhoto && !previewFailed ? (
            <img
              src={coverPhoto.src}
              alt="Public listing preview"
              className="h-full w-full object-cover"
              onError={() => setPreviewFailed(true)}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-surface text-body-sm text-muted">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                image
              </span>
              <span>Preview unavailable</span>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2 md:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-success-container px-2.5 py-0.5 font-label text-label-md text-on-success-container">
              Public Preview
            </span>
            <span className="font-mono text-mono-sm text-muted">{draft.reraId || 'RERA on request'}</span>
          </div>
          <p className="font-headline text-headline-sm tabular-nums text-content">{publicPrice}</p>
          <h3 className="font-title text-title-lg text-content">{draft.title || 'Untitled property'}</h3>
          <p className="flex items-start gap-1 text-body-sm text-muted">
            <span className="material-symbols-outlined text-body-md text-brand" aria-hidden="true">
              location_on
            </span>
            <span>{fullLocationLine || 'Location on request'}</span>
          </p>
          <p className="text-body-sm tabular-nums text-muted">
            {draft.bedrooms || 'Rooms on request'} · {bathLabel} · {area} ·{' '}
            {formatFloorForPreview(draft.floor)}
          </p>
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5" htmlFor={FIELD_IDS.confirmation}>
        <input
          id={FIELD_IDS.confirmation}
          type="checkbox"
          checked={draft.confirmation}
          aria-invalid={Boolean(errors.confirmation)}
          aria-describedby={describedBy(errors.confirmation && errorId(FIELD_IDS.confirmation))}
          onChange={(event) => updateField('confirmation', event.target.checked)}
          disabled={Boolean(submission)}
          className={cx(
            'mt-0.5 h-4 w-4 rounded border-outline accent-brand',
            errors.confirmation && 'border-error',
          )}
        />
        <span className="text-body-sm text-muted">
          I confirm the RERA ID, carpet area, and ownership authorization are accurate for admin
          verification.
        </span>
      </label>
      <FieldError id={errorId(FIELD_IDS.confirmation)} message={errors.confirmation} />

      {submission ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-md bg-success-container p-4 text-on-success-container"
        >
          <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
            check_circle
          </span>
          <div className="flex flex-col gap-1">
            <p className="font-title text-title-sm">Property submitted successfully</p>
            <p className="text-body-sm">Your property has been submitted for Admin review.</p>
            <dl className="mt-2 grid grid-cols-1 gap-1 text-body-sm sm:grid-cols-2">
              <div><dt className="font-label text-label-md">Listing ID</dt><dd>{submission.listingId ? `#${submission.listingId}` : 'Not available'}</dd></div>
              <div><dt className="font-label text-label-md">Property title</dt><dd>{submission.title || 'Untitled property'}</dd></div>
              <div><dt className="font-label text-label-md">Submission status</dt><dd>Pending Review</dd></div>
            </dl>
            <div className="mt-2">
              <Link to="/seller/dashboard?tab=my-properties" className={cx('font-label text-label-md underline', FOCUS_CLASS)}>
                Go to My Properties
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </StepCard>
  )
}
