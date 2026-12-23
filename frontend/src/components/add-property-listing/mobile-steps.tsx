import { useRef, useState } from 'react'
import type { DragEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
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
  UpdateField,
} from './model'
import type { AddPropertySubmissionResult } from './steps'

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3 py-2.5 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'
const SELECT_CLASS = `${INPUT_CLASS} cursor-pointer`
const ERROR_INPUT_CLASS = 'border-error focus:border-error focus:ring-error'
const FOCUS_CLASS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'
const CARD_CLASS = 'flex flex-col gap-4 rounded-md border border-border bg-surface-lowest p-4'
const LABEL_CLASS = 'font-label text-label-md text-content'

export type MobileStepProps = {
  draft: ListingDraft
  errors: FormErrors
  updateField: UpdateField
}

type StepCardProps = {
  id: string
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

function StepCard({ id, title, description, children }: StepCardProps) {
  return (
    <section id={id} className={CARD_CLASS}>
      <div className="flex flex-col gap-0.5">
        <h2 className="font-headline text-headline-lg-mobile text-content">{title}</h2>
        {description ? <p className="text-body-sm text-muted">{description}</p> : null}
      </div>
      {children}
    </section>
  )
}

function TextField({
  id,
  label,
  value,
  error,
  placeholder,
  inputMode,
  type = 'text',
  onChange,
  help,
  className,
}: {
  id: string
  label: string
  value: string
  error?: string
  placeholder?: string
  inputMode?: 'text' | 'decimal' | 'numeric'
  type?: 'text' | 'number'
  onChange: (value: string) => void
  help?: ReactNode
  className?: string
}) {
  return (
    <label className="flex flex-col gap-1" htmlFor={id}>
      <span className={LABEL_CLASS}>{label}</span>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        required
        value={value}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(`${id}-help`, error && errorId(id))}
        onChange={(event) => onChange(event.target.value)}
        className={cx(INPUT_CLASS, className, error && ERROR_INPUT_CLASS)}
      />
      {help ? (
        <span id={`${id}-help`} className="text-body-sm text-muted">
          {help}
        </span>
      ) : null}
      <FieldError id={errorId(id)} message={error} />
    </label>
  )
}

function SelectField<Value extends string>({
  id,
  label,
  value,
  error,
  options,
  emptyLabel,
  onChange,
}: {
  id: string
  label: string
  value: Value | ''
  error?: string
  options: readonly Value[]
  emptyLabel: string
  onChange: (value: Value | '') => void
}) {
  return (
    <label className="flex flex-col gap-1" htmlFor={id}>
      <span className={LABEL_CLASS}>{label}</span>
      <select
        id={id}
        required
        value={value}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(error && errorId(id))}
        onChange={(event) => onChange(event.target.value as Value | '')}
        className={cx(SELECT_CLASS, error && ERROR_INPUT_CLASS)}
      >
        <option value="" disabled>
          {emptyLabel}
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <FieldError id={errorId(id)} message={error} />
    </label>
  )
}

export function MobileBasicInfoStep({ draft, errors, updateField }: MobileStepProps) {
  const listingForId = FIELD_IDS.listingFor

  return (
    <>
      <section id="mobile-step-panel-1" className={CARD_CLASS}>
        <h1 className="font-headline text-headline-lg-mobile text-content">Basic information</h1>

      <TextField
        id={FIELD_IDS.title}
        label="Property title"
        value={draft.title}
        error={errors.title}
        placeholder="e.g., 3 BHK Sunlit Residence near Pali Hill"
        onChange={(value) => updateField('title', value)}
      />

      <SelectField
        id={FIELD_IDS.propertyType}
        label="Property type"
        value={draft.propertyType}
        error={errors.propertyType}
        options={PROPERTY_TYPES}
        emptyLabel="Select property type"
        onChange={(value) => updateField('propertyType', value)}
      />

      <fieldset
        id={listingForId}
        tabIndex={-1}
        aria-invalid={Boolean(errors.listingFor)}
        aria-describedby={describedBy(errors.listingFor && errorId(listingForId))}
        className="m-0 flex flex-col gap-1 border-0 p-0 focus:outline-none"
      >
        <legend className={LABEL_CLASS}>Listing for</legend>
        <div className="grid grid-cols-2 rounded border border-border bg-surface-low p-1">
          {LISTING_MODES.map((mode) => {
            const selected = draft.listingFor === mode
            return (
              <label
                key={mode}
                className={cx(
                  'cursor-pointer rounded py-2 text-center font-label text-label-md transition-colors duration-state-change',
                  FOCUS_CLASS,
                  selected ? 'bg-brand text-on-brand' : 'text-muted hover:text-content',
                )}
              >
                <input
                  type="radio"
                  name="mobile-add-property-listing-for"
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

      <TextField
        id={FIELD_IDS.askingPrice}
        label="Asking price (INR ₹)"
        value={draft.askingPrice}
        error={errors.askingPrice}
        inputMode="decimal"
        className="tabular-nums"
        help={
          parseInrAmount(draft.askingPrice) === null
            ? 'Enter an amount to see its public formatting.'
            : `Formatted publicly as ${formatCompactInr(parseInrAmount(draft.askingPrice) ?? 0)}`
        }
        onChange={(value) => updateField('askingPrice', value)}
      />

      </section>

      <div className="flex items-start gap-2.5 rounded-md border border-border bg-surface-low p-3.5">
        <span className="material-symbols-outlined mt-0.5 shrink-0 text-title-md text-brand" aria-hidden="true">
          lock
        </span>
        <p className="text-body-sm text-muted">
          In Step 3, your exact street and unit number are stored privately and never shown on
          public listings.
        </p>
      </div>
    </>
  )
}

export function MobileDetailsStep({ draft, errors, updateField }: MobileStepProps) {
  return (
    <StepCard
      id="mobile-step-panel-2"
      title="Property details & amenities"
      description="Configure the core property facts and select available amenities."
    >
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          id={FIELD_IDS.bedrooms}
          label="Bedrooms"
          value={draft.bedrooms}
          error={errors.bedrooms}
          options={BEDROOM_OPTIONS}
          emptyLabel="Select"
          onChange={(value) => updateField('bedrooms', value)}
        />
        <SelectField
          id={FIELD_IDS.bathrooms}
          label="Bathrooms"
          value={draft.bathrooms}
          error={errors.bathrooms}
          options={BATHROOM_OPTIONS}
          emptyLabel="Select"
          onChange={(value) => updateField('bathrooms', value)}
        />
      </div>

      <TextField
        id={FIELD_IDS.carpetArea}
        label="Carpet area (sq. ft.)"
        value={draft.carpetArea}
        error={errors.carpetArea}
        inputMode="numeric"
        className="tabular-nums"
        onChange={(value) => updateField('carpetArea', value)}
      />

      <TextField
        id={FIELD_IDS.floor}
        label="Floor"
        value={draft.floor}
        error={errors.floor}
        onChange={(value) => updateField('floor', value)}
      />

      <SelectField
        id={FIELD_IDS.propertyAge}
        label="Property age"
        value={draft.propertyAge}
        error={errors.propertyAge}
        options={PROPERTY_AGE_OPTIONS}
        emptyLabel="Select"
        onChange={(value) => updateField('propertyAge', value)}
      />

      <fieldset id={FIELD_IDS.amenities} className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className={LABEL_CLASS}>Amenities</legend>
        <div className="grid grid-cols-2 gap-3">
          {AMENITIES.map((amenity, index) => (
            <label
              key={amenity}
              htmlFor={`mobile-amenity-${index}`}
              className="flex items-center gap-2 text-body-md text-content"
            >
              <input
                id={`mobile-amenity-${index}`}
                type="checkbox"
                checked={draft.amenities.includes(amenity)}
                onChange={() => {
                  const selected = draft.amenities.includes(amenity)
                  updateField(
                    'amenities',
                    selected
                      ? draft.amenities.filter((item) => item !== amenity)
                      : [...draft.amenities, amenity],
                  )
                }}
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

export function MobileLocationStep({ draft, errors, updateField }: MobileStepProps) {
  return (
    <StepCard
      id="mobile-step-panel-3"
      title="Location & privacy settings"
      description="Public visitors only see your locality and nearby landmark."
    >
      <SelectField
        id={FIELD_IDS.country}
        label="Country"
        value={draft.country}
        error={errors.country}
        options={COUNTRY_OPTIONS}
        emptyLabel="Select"
        onChange={(value) => updateField('country', value)}
      />

      <div className="grid grid-cols-2 gap-3">
        <TextField
          id={FIELD_IDS.state}
          label="State"
          value={draft.state}
          error={errors.state}
          onChange={(value) => updateField('state', value)}
        />
        <TextField
          id={FIELD_IDS.city}
          label="City"
          value={draft.city}
          error={errors.city}
          onChange={(value) => updateField('city', value)}
        />
      </div>

      <TextField
        id={FIELD_IDS.locality}
        label="Public locality"
        value={draft.locality}
        error={errors.locality}
        onChange={(value) => updateField('locality', value)}
      />

      <TextField
        id={FIELD_IDS.landmark}
        label="Nearby landmark"
        value={draft.landmark}
        error={errors.landmark}
        onChange={(value) => updateField('landmark', value)}
      />

      <div className="flex flex-col gap-2 rounded-md border border-border bg-surface-low p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={cx(LABEL_CLASS, 'flex items-center gap-1.5')}>
            <span className="material-symbols-outlined text-title-md text-brand" aria-hidden="true">
              lock
            </span>
            <span>Private exact address</span>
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
            'mobile-address-help',
            errors.exactAddress && errorId(FIELD_IDS.exactAddress),
          )}
          onChange={(event) => updateField('exactAddress', event.target.value)}
          className={cx(INPUT_CLASS, errors.exactAddress && ERROR_INPUT_CLASS)}
        />
        <span id="mobile-address-help" className="text-body-sm text-muted">
          Never displayed on search results, property detail pages, or public previews.
        </span>
        <FieldError id={errorId(FIELD_IDS.exactAddress)} message={errors.exactAddress} />
      </div>
    </StepCard>
  )
}

type MobilePhotosStepProps = {
  photos: ListingPhoto[]
  error?: string
  message: string | null
  messageIsError: boolean
  onFiles: (files: File[]) => void
  onRemove: (id: string) => void
  onMove: (id: string, direction: 'left' | 'right') => void
}

export function MobilePhotosStep({
  photos,
  error,
  message,
  messageIsError,
  onFiles,
  onRemove,
  onMove,
}: MobilePhotosStepProps) {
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
      id="mobile-step-panel-4"
      title="Property photos"
      description="Add at least 3 photos. Reorder to set the primary cover image."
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
        <p className="font-title text-title-sm text-content">Browse property photos</p>
        <p id="mobile-photo-help" className="text-body-sm text-muted">
          JPG or PNG up to 10 MB each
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
            'mobile-photo-help',
            message && 'mobile-photo-message',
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
            'rounded border border-border bg-surface-lowest px-4 py-2 font-label text-label-md text-content hover:bg-surface-low',
            FOCUS_CLASS,
          )}
        >
          Browse photos
        </button>
      </div>

      {message ? (
        <p
          id="mobile-photo-message"
          role={messageIsError ? 'alert' : 'status'}
          className={cx('text-body-sm', messageIsError ? 'text-error' : 'text-muted')}
        >
          {message}
        </p>
      ) : null}

      <div
        id="mobile-photo-grid"
        aria-label="Selected property photos"
        className="grid grid-cols-2 gap-3"
      >
        {photos.length === 0 ? (
          <p className="col-span-2 rounded-md border border-border bg-surface-low p-4 text-body-md text-muted">
            No photos selected. Add at least 3 photos to continue.
          </p>
        ) : null}

        {photos.map((photo, index) => (
          <figure
            key={photo.id}
            className="flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-surface-lowest"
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
                <span className={cx('absolute right-2 top-2 rounded-full px-2 py-0.5 font-label text-label-md',
                  photo.uploadStatus === 'uploaded' && 'bg-success-container text-on-success-container',
                  photo.uploadStatus === 'uploading' && 'bg-surface-lowest text-content border border-border',
                  photo.uploadStatus === 'failed' && 'bg-error-container text-on-error-container',
                  photo.uploadStatus === 'local' && 'bg-surface-lowest text-muted border border-border',
                )}>{photo.uploadStatus === 'uploaded' ? 'Uploaded' : photo.uploadStatus === 'uploading' ? 'Uploading…' : photo.uploadStatus === 'failed' ? 'Failed' : 'Selected'}</span>
              ) : null}
            </div>
            <figcaption className="flex flex-col gap-1 border-t border-border p-2">
              {photo.uploadStatus === 'failed' && photo.uploadError ? <p className="text-body-sm text-error" role="alert">{photo.uploadError}</p> : null}
              <div className="flex items-center justify-between gap-1">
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
                className={cx('font-label text-label-md text-error hover:underline', FOCUS_CLASS)}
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

export function MobileDescriptionStep({ draft, errors, updateField }: MobileStepProps) {
  return (
    <StepCard id="mobile-step-panel-5" title="Description & features">
      <label className="flex flex-col gap-1" htmlFor={FIELD_IDS.description}>
        <span className={LABEL_CLASS}>Property description</span>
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
        <legend className={LABEL_CLASS}>Additional features</legend>
        <div className="flex flex-wrap gap-2">
          {FEATURES.map((feature) => {
            const selected = draft.features.includes(feature)
            return (
              <button
                key={feature}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  updateField(
                    'features',
                    selected
                      ? draft.features.filter((item) => item !== feature)
                      : [...draft.features, feature],
                  )
                }}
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

type MobileReviewStepProps = MobileStepProps & {
  submission: AddPropertySubmissionResult | null
}

export function MobileReviewStep({
  draft,
  errors,
  updateField,
  submission,
}: MobileReviewStepProps) {
  const [failedPreviewIds, setFailedPreviewIds] = useState<ReadonlySet<string>>(() => new Set())
  const coverPhoto = draft.photos[0]
  const coverId = coverPhoto?.id ?? ''
  const previewFailed = failedPreviewIds.has(coverId)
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
      id="mobile-step-panel-6"
      title="Review & submit"
      description="Public preview omits your exact private address."
    >
      <div className="flex flex-col gap-3 rounded-md border border-border bg-surface-low p-3">
        <div className="aspect-[4/3] w-full overflow-hidden rounded">
          {coverPhoto && !previewFailed ? (
            <img
              src={coverPhoto.src}
              alt="Public listing preview"
              className="h-full w-full object-cover"
              onError={() =>
                setFailedPreviewIds((current) => new Set(current).add(coverId))
              }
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
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-success-container px-2.5 py-0.5 font-label text-label-md text-on-success-container">
              Public Preview
            </span>
            <span className="font-mono text-mono-sm text-muted">
              {draft.reraId || 'RERA on request'}
            </span>
          </div>
          <p className="font-headline text-headline-sm tabular-nums text-content">{publicPrice}</p>
          <p className="font-title text-title-lg text-content">{draft.title || 'Untitled property'}</p>
          <p className="text-body-sm text-muted">{fullLocationLine || 'Location on request'}</p>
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
        <div role="status" className="flex items-start gap-3 rounded-md bg-success-container p-4 text-on-success-container">
          <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">check_circle</span>
          <div className="flex flex-col gap-1">
            <p className="font-title text-title-sm">Property submitted successfully</p>
            <p className="text-body-sm">Your property has been submitted for Admin review.</p>
            <dl className="mt-2 grid grid-cols-1 gap-1 text-body-sm">
              <div><dt className="font-label text-label-md">Listing ID</dt><dd>{submission.listingId ? `#${submission.listingId}` : 'Not available'}</dd></div>
              <div><dt className="font-label text-label-md">Property title</dt><dd>{submission.title || 'Untitled property'}</dd></div>
              <div><dt className="font-label text-label-md">Submission status</dt><dd>Pending Review</dd></div>
            </dl>
            <div className="mt-2">
              <Link to="/seller/dashboard?tab=my-properties" className={cx('font-label text-label-md underline', FOCUS_CLASS)}>Go to My Properties</Link>
            </div>
          </div>
        </div>
      ) : null}
    </StepCard>
  )
}
