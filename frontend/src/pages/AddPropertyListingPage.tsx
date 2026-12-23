import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { cx } from '../lib/cx'
import {
  FIELD_IDS,
  INITIAL_DRAFT,
  STEP_LABELS,
  firstNameForStep,
  findFirstInvalidStep,
  firstErrorField,
  parseInrAmount,
  validateStep,
} from '../components/add-property-listing/model'
import type {
  FormErrors,
  ListingDraft,
  ListingPhoto,
  StepNumber,
  UpdateField,
} from '../components/add-property-listing/model'
import {
  BasicInfoStep,
  DescriptionStep,
  DetailsStep,
  LocationStep,
  PhotosStep,
  ReviewStep,
} from '../components/add-property-listing/steps'
import { api } from '../api/client'
import {
  ApiError,
  type BrokerListingImageUploadResponse,
  type BrokerListingMutationRequest,
  type BrokerListingMutationResponse,
} from '../api/types'

const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png']
const MAX_PHOTO_BYTES = 10 * 1024 * 1024
const FOCUS_CLASS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'

function createDraft(): ListingDraft {
  return {
    ...INITIAL_DRAFT,
    // Start empty for real use (avoid demo-prefilled business data being submitted accidentally).
    title: '',
    propertyType: '',
    listingFor: '',
    askingPrice: '',
    reraId: '',
    bedrooms: '',
    bathrooms: '',
    carpetArea: '',
    floor: '',
    propertyAge: '',
    amenities: [],
    country: 'India',
    state: '',
    city: '',
    locality: '',
    landmark: '',
    exactAddress: '',
    photos: [],
    description: '',
    features: [],
    confirmation: false,
  }
}

function toBackendPropertyType(ui: ListingDraft['propertyType']): string {
  switch (ui) {
    case 'Apartment':
      return 'apartment'
    case 'Independent Villa':
      return 'independent_house'
    case 'Penthouse':
      return 'apartment' // closest allowed backend value; original preserved in details_json
    case 'Commercial Office':
      return 'commercial'
    case 'Residential Plot':
      return 'plot'
    default:
      return ''
  }
}

function makeApproxMapCell(draft: ListingDraft): string {
  const parts = [draft.country || 'IN', draft.state, draft.city, draft.locality]
    .map((p) => p.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))
    .filter(Boolean)
  const base = parts.join('_') || 'manual'
  // backend allows /^[A-Za-z0-9_\-:.]+$/ max 32 chars
  const safe = base.replace(/[^A-Za-z0-9_\-:.]/g, '').slice(0, 32)
  return safe || 'manual'
}

function buildPayload(draft: ListingDraft): BrokerListingMutationRequest {
  const amount = parseInrAmount(draft.askingPrice)
  const priceMinorUnits = amount === null ? null : Math.round(amount * 100)
  return {
    title: draft.title.trim(),
    description: draft.description.trim(),
    property_type: toBackendPropertyType(draft.propertyType),
    city: draft.city.trim(),
    area_locality: draft.locality.trim(),
    approx_map_cell: makeApproxMapCell(draft),
    price_minor_units: priceMinorUnits,
    currency_code: 'INR',
    details_json: {
      listing_for: draft.listingFor,
      rera_id: draft.reraId.trim(),
      bedrooms: draft.bedrooms,
      bathrooms: draft.bathrooms,
      carpet_area_sqft: draft.carpetArea.trim(),
      floor: draft.floor.trim(),
      property_age: draft.propertyAge,
      amenities: draft.amenities,
      country: draft.country,
      state: draft.state.trim(),
      landmark: draft.landmark.trim(),
      features: draft.features,
      ui_property_type: draft.propertyType,
      // Exact address intentionally NOT sent to avoid leaking it via any future public details_json exposure.
      // Photos are not uploaded (no backend photo endpoint/storage); only metadata kept for UI context.
      photos_count: draft.photos.length,
      photo_names: draft.photos.map((p) => p.name).slice(0, 20),
    },
  }
}

export function AddPropertyListingPage() {
  const [draft, setDraft] = useState<ListingDraft>(createDraft)
  const [currentStep, setCurrentStep] = useState<StepNumber>(1)
  const [errors, setErrors] = useState<FormErrors>({})
  const [bannerVisible, setBannerVisible] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submittedListingId, setSubmittedListingId] = useState<number | null>(null)
  const [draftBadgeVisible, setDraftBadgeVisible] = useState(false)
  const [photoMessage, setPhotoMessage] = useState<string | null>(null)
  const [photoMessageIsError, setPhotoMessageIsError] = useState(false)
  const [listingId, setListingId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [uploadingImages, setUploadingImages] = useState(false)
  const objectUrlsRef = useRef<Set<string>>(new Set())
  const draftRef = useRef<ListingDraft>(draft)
  draftRef.current = draft

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Add Property Listing — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    const objectUrls = objectUrlsRef.current
    return () => {
      objectUrls.forEach((url) => URL.revokeObjectURL(url))
      objectUrls.clear()
    }
  }, [])

  const updateField = useCallback<UpdateField>((field, value) => {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setSubmitted(false)
    setStatusError(null)
  }, [])

  const toggleAmenity = useCallback((amenity: string) => {
    setDraft((current) => ({
      ...current,
      amenities: current.amenities.includes(amenity)
        ? current.amenities.filter((item) => item !== amenity)
        : [...current.amenities, amenity],
    }))
    setSubmitted(false)
  }, [])

  const toggleFeature = useCallback((feature: string) => {
    setDraft((current) => ({
      ...current,
      features: current.features.includes(feature)
        ? current.features.filter((item) => item !== feature)
        : [...current.features, feature],
    }))
    setSubmitted(false)
  }, [])

  const handlePhotoFiles = useCallback((files: File[]) => {
    if (files.length === 0) return

    const additions: ListingPhoto[] = []
    const skipped: string[] = []

    files.forEach((file, index) => {
      if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) {
        skipped.push(`${file.name} (JPG or PNG only)`)
        return
      }
      if (file.size > MAX_PHOTO_BYTES) {
        skipped.push(`${file.name} (over 10 MB)`)
        return
      }

      const src = URL.createObjectURL(file)
      objectUrlsRef.current.add(src)
      additions.push({
        id: `local-${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`,
        src,
        alt: file.name,
        name: file.name,
        isLocalPreview: true,
        file,
        uploadStatus: 'local',
        uploadError: null,
        serverImageId: null,
        serverFileUrl: null,
      })
    })

    if (additions.length > 0) {
      setDraft((current) => ({ ...current, photos: [...current.photos, ...additions] }))
    }

    if (skipped.length > 0) {
      const preview = skipped.slice(0, 2).join(', ')
      setPhotoMessage(
        `Skipped ${skipped.length} file${skipped.length === 1 ? '' : 's'}: ${preview}${skipped.length > 2 ? '…' : ''}. ${additions.length > 0 ? 'Other selected photos were added and will upload after the listing is saved.' : ''}`.trim(),
      )
      setPhotoMessageIsError(true)
    } else if (additions.length > 0) {
      setPhotoMessage(
        `${additions.length} photo${additions.length === 1 ? '' : 's'} selected. Actual upload will start after the listing is submitted and a server listing ID is confirmed.`,
      )
      setPhotoMessageIsError(false)
    } else {
      setPhotoMessage('No photos added. Use JPG or PNG images up to 10 MB each.')
      setPhotoMessageIsError(true)
    }

    setErrors((current) => ({ ...current, photos: undefined }))
    setSubmitted(false)
  }, [])

  const removePhoto = useCallback((id: string) => {
    setDraft((current) => {
      const removed = current.photos.find((photo) => photo.id === id)
      if (removed?.isLocalPreview) {
        URL.revokeObjectURL(removed.src)
        objectUrlsRef.current.delete(removed.src)
      }
      return { ...current, photos: current.photos.filter((photo) => photo.id !== id) }
    })
    setPhotoMessage(null)
    setSubmitted(false)
  }, [])

  const movePhoto = useCallback((id: string, direction: 'left' | 'right') => {
    setDraft((current) => {
      const index = current.photos.findIndex((photo) => photo.id === id)
      const targetIndex = index + (direction === 'left' ? -1 : 1)
      if (index < 0 || targetIndex < 0 || targetIndex >= current.photos.length) return current

      const photos = [...current.photos]
      const [photo] = photos.splice(index, 1)
      if (!photo) return current
      photos.splice(targetIndex, 0, photo)
      return { ...current, photos }
    })
    setSubmitted(false)
  }, [])

  function focusField(field: keyof ListingDraft) {
    window.requestAnimationFrame(() => {
      const element = document.getElementById(FIELD_IDS[field])
      if (element instanceof HTMLElement) element.focus()
    })
  }

  function showStepErrors(nextErrors: FormErrors, step: StepNumber) {
    setErrors(nextErrors)
    setBannerVisible(true)
    const field = firstNameForStep(step, nextErrors) ?? firstErrorField(nextErrors)
    if (field) focusField(field)
  }

  function goToStep(target: StepNumber) {
    if (target === currentStep) return

    if (target < currentStep) {
      setErrors({})
      setBannerVisible(false)
      setCurrentStep(target)
      return
    }

    for (let step = currentStep; step < target; step += 1) {
      const nextStep = step as StepNumber
      const nextErrors = validateStep(nextStep, draft)
      if (Object.keys(nextErrors).length > 0) {
        setCurrentStep(nextStep)
        showStepErrors(nextErrors, nextStep)
        return
      }
    }

    setErrors({})
    setBannerVisible(false)
    setCurrentStep(target)
  }

  async function saveDraftToBackend(showBadge: boolean): Promise<number | null> {
    if (saving || submitting) return listingId
    setSaving(true)
    setStatusError(null)
    try {
      const payload = buildPayload(draft)
      if (listingId) {
        const res = await api.patch<BrokerListingMutationResponse>(`/broker/listings/${listingId}`, payload)
        const id = res?.data?.listing?.id ?? listingId
        setListingId(id)
        if (showBadge) { setDraftBadgeVisible(true); setStatusMessage('Draft saved to server.') }
        return id
      }
      const res = await api.post<BrokerListingMutationResponse>('/broker/listings', payload)
      const id = res?.data?.listing?.id ?? null
      if (typeof id === 'number' && id > 0) {
        setListingId(id)
        if (showBadge) { setDraftBadgeVisible(true); setStatusMessage('Draft saved to server.') }
        return id
      }
      setStatusError('Listing was created but no listing ID was returned. Please refresh My properties.')
      return null
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Could not save listing.'
      setStatusError(msg)
      return null
    } finally {
      setSaving(false)
    }
  }

  function updatePhotoUpload(photoId: string, patch: Partial<ListingPhoto>) {
    setDraft((current) => ({
      ...current,
      photos: current.photos.map((p) => (p.id === photoId ? { ...p, ...patch } : p)),
    }))
  }

  async function uploadPendingImages(targetListingId: number): Promise<{ uploaded: number; failed: number; remaining: number }> {
    const photos = draftRef.current.photos
    const pending = photos.filter((p) => p.file && p.uploadStatus !== 'uploaded' && p.uploadStatus !== 'uploading')
    if (pending.length === 0) {
      const failed = photos.filter((p) => p.uploadStatus === 'failed').length
      const uploaded = photos.filter((p) => p.uploadStatus === 'uploaded').length
      return { uploaded, failed, remaining: failed }
    }

    setUploadingImages(true)
    let uploadedCount = photos.filter((p) => p.uploadStatus === 'uploaded').length
    let failedCount = 0

    for (let index = 0; index < pending.length; index += 1) {
      const photo = pending[index]
      const file = photo.file
      if (!file) continue
      updatePhotoUpload(photo.id, { uploadStatus: 'uploading', uploadError: null })
      try {
        const form = new FormData()
        form.append('file', file, file.name)
        form.append('alt_text', photo.alt || file.name)
        // Preserve current ordering as sort_order (1-based).
        const sortOrder = Math.max(1, photos.findIndex((p) => p.id === photo.id) + 1)
        form.append('sort_order', String(sortOrder))
        const res = await api.postMultipart<BrokerListingImageUploadResponse>(
          `/broker/listings/${targetListingId}/images`,
          form,
        )
        const image = res?.data?.image
        updatePhotoUpload(photo.id, {
          uploadStatus: 'uploaded',
          uploadError: null,
          serverImageId: typeof image?.id === 'number' ? image.id : photo.serverImageId ?? null,
          serverFileUrl: typeof image?.file_url === 'string' ? image.file_url : photo.serverFileUrl ?? null,
        })
        uploadedCount += 1
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Image upload failed.'
        updatePhotoUpload(photo.id, { uploadStatus: 'failed', uploadError: msg })
        failedCount += 1
      }
    }

    setUploadingImages(false)
    const latest = draftRef.current.photos
    const remaining = latest.filter((p) => p.file && p.uploadStatus !== 'uploaded').length
    const failed = latest.filter((p) => p.uploadStatus === 'failed').length
    return { uploaded: latest.filter((p) => p.uploadStatus === 'uploaded').length || uploadedCount, failed, remaining }
  }

  async function handleSaveDraft() {
    if (submitted) return
    // Minimal validation for draft: require core fields backend requires.
    const payload = buildPayload(draft)
    const missing: string[] = []
    if (!payload.title) missing.push('title')
    if (!payload.description) missing.push('description')
    if (!payload.property_type) missing.push('property type')
    if (!payload.city) missing.push('city')
    if (!payload.area_locality) missing.push('locality')
    if (!payload.approx_map_cell) missing.push('map cell')
    if (missing.length > 0) {
      setStatusError(`Please fill required fields before saving: ${missing.join(', ')}.`)
      return
    }
    await saveDraftToBackend(true)
  }

  async function handleRetryImageUploads() {
    const id = submittedListingId ?? listingId
    if (!id || uploadingImages) return
    setStatusError(null)
    setStatusMessage('Retrying failed photo uploads...')
    const result = await uploadPendingImages(id)
    if (result.failed > 0 || result.remaining > 0) {
      setStatusError(`Listing submitted for review, but ${result.failed || result.remaining} photo${(result.failed || result.remaining) === 1 ? '' : 's'} could not be uploaded. You can retry failed uploads.`)
      setStatusMessage(`Listing submitted (ID #${id}). ${result.uploaded} photo${result.uploaded === 1 ? '' : 's'} uploaded.`)
    } else {
      setStatusError(null)
      setStatusMessage(`Listing submitted (ID #${id}). All ${result.uploaded} photo${result.uploaded === 1 ? '' : 's'} uploaded for admin review.`)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatusError(null)
    setStatusMessage(null)

    if (currentStep < 6) {
      const nextErrors = validateStep(currentStep, draft)
      if (Object.keys(nextErrors).length > 0) {
        showStepErrors(nextErrors, currentStep)
        return
      }
      // Persist progress when moving forward (best effort) to avoid data loss.
      if (!saving && !submitting && !submitted) {
        const payload = buildPayload(draft)
        const hasCore = payload.title && payload.description && payload.property_type && payload.city && payload.area_locality
        if (hasCore) {
          void saveDraftToBackend(false)
        }
      }
      setErrors({})
      setBannerVisible(false)
      setCurrentStep((currentStep + 1) as StepNumber)
      return
    }

    const invalidStep = findFirstInvalidStep(draft)
    if (invalidStep !== null) {
      setCurrentStep(invalidStep)
      showStepErrors(validateStep(invalidStep, draft), invalidStep)
      return
    }

    if (submitting || saving || submitted) return
    setSubmitting(true)
    try {
      const payload = buildPayload(draft)
      let id = listingId
      if (id) {
        const res = await api.patch<BrokerListingMutationResponse>(`/broker/listings/${id}`, payload)
        id = res?.data?.listing?.id ?? id
        setListingId(id)
      } else {
        const res = await api.post<BrokerListingMutationResponse>('/broker/listings', payload)
        id = res?.data?.listing?.id ?? null
        if (typeof id === 'number' && id > 0) setListingId(id)
      }

      const confirmedId = typeof id === 'number' && id > 0 ? id : null
      if (!confirmedId) {
        throw new Error('Listing was saved but no server listing ID was returned.')
      }

      setErrors({})
      setBannerVisible(false)
      setSubmittedListingId(confirmedId)
      setSubmitted(true)
      setStatusMessage(null)
      setStatusError(null)

      // Upload actual image files after listing ID is confirmed.
      const pendingPhotos = draftRef.current.photos.filter((p) => p.file && p.uploadStatus !== 'uploaded')
      if (pendingPhotos.length > 0) {
        setStatusMessage(`Listing submitted. Uploading ${pendingPhotos.length} photo${pendingPhotos.length === 1 ? '' : 's'}...`)
        const result = await uploadPendingImages(confirmedId)
        if (result.failed > 0 || result.remaining > 0) {
          setStatusError(`Listing submitted for review, but ${result.failed || result.remaining} photo${(result.failed || result.remaining) === 1 ? '' : 's'} could not be uploaded. You can retry failed uploads.`)
          setStatusMessage(`Listing submitted (ID #${confirmedId}). ${result.uploaded} photo${result.uploaded === 1 ? '' : 's'} uploaded.`)
        } else {
          setStatusMessage(`Listing submitted (ID #${confirmedId}). All ${result.uploaded} photo${result.uploaded === 1 ? '' : 's'} uploaded for admin review.`)
        }
      } else {
        setStatusMessage(`Listing submitted for review (ID #${confirmedId}).`)
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : (err instanceof Error ? err.message : 'Could not submit listing.')
      setStatusError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const nextLabel =
    currentStep < 6
      ? `Next: ${STEP_LABELS[currentStep as Exclude<StepNumber, 6>]}`
      : (submitting ? 'Submitting...' : (submitted ? 'Submitted' : 'Submit for approval'))

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/seller/dashboard"
            className={cx(
              'inline-flex shrink-0 items-center gap-1.5 font-label text-label-lg text-muted hover:text-content',
              FOCUS_CLASS,
            )}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Dashboard</span>
          </Link>
          <span className="text-outline" aria-hidden="true">
            |
          </span>
          <span className="truncate font-title text-title-md text-content">
            Add property listing
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {draftBadgeVisible ? (
            <span
              role="status"
              className="rounded-full bg-success-container px-3 py-1 font-label text-label-md text-on-success-container"
            >
              {statusMessage ?? 'Draft saved to server.'}
            </span>
          ) : null}
          <Button variant="secondary" size="sm" onClick={() => { void handleSaveDraft() }} disabled={saving || submitting || submitted}>
            {saving ? 'Saving...' : (submitted ? 'Submitted' : 'Save draft')}
          </Button>
        </div>
      </div>

      {statusError ? (
        <div role="alert" className="mx-auto w-full max-w-4xl rounded-md bg-error-container p-4 text-on-error-container text-body-sm">
          <p className="font-title text-title-sm">Could not save listing</p>
          <p>{statusError}</p>
        </div>
      ) : null}
      {statusMessage && !draftBadgeVisible ? (
        <div role="status" className="mx-auto w-full max-w-4xl rounded-md bg-success-container p-4 text-on-success-container text-body-sm">
          {statusMessage}
        </div>
      ) : null}

      <nav
        aria-label="Listing creation steps"
        className="grid grid-cols-3 gap-2 rounded-md border border-border bg-surface-low p-3 md:grid-cols-6"
      >
        {STEP_LABELS.map((label, index) => {
          const step = (index + 1) as StepNumber
          const active = step === currentStep
          return (
            <button
              key={label}
              type="button"
              aria-current={active ? 'step' : undefined}
              aria-label={`Step ${step}: ${label}`}
              onClick={() => goToStep(step)}
              className={cx(
                'flex min-w-0 items-center gap-2 rounded px-3 py-2 text-left font-label text-label-md transition-colors duration-state-change',
                FOCUS_CLASS,
                active
                  ? 'bg-brand text-on-brand'
                  : 'border border-border bg-surface-lowest text-muted hover:text-content',
              )}
            >
              <span
                className={cx(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full tabular-nums',
                  active ? 'bg-on-brand/20' : 'bg-surface-container',
                )}
              >
                {step}
              </span>
              <span className="truncate">{label}</span>
            </button>
          )
        })}
      </nav>

      {bannerVisible ? (
        <div
          role="alert"
          className="mx-auto flex w-full max-w-4xl items-start justify-between gap-3 rounded-md bg-error-container p-4 text-on-error-container"
        >
          <div className="flex items-start gap-2.5">
            <span
              className="material-symbols-outlined mt-0.5 text-title-md shrink-0"
              aria-hidden="true"
            >
              error
            </span>
            <div className="text-body-sm">
              <p className="font-title text-title-sm">Complete required fields before continuing</p>
              <p>Price must be a valid INR amount and at least 3 property photos are required.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            className={cx('shrink-0 font-label text-label-md underline', FOCUS_CLASS)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={(e) => { void handleSubmit(e) }}
        className="mx-auto flex w-full max-w-4xl flex-col gap-6 lg:px-6"
      >
        {currentStep === 1 ? (
          <BasicInfoStep draft={draft} errors={errors} updateField={updateField} />
        ) : null}
        {currentStep === 2 ? (
          <DetailsStep
            draft={draft}
            errors={errors}
            updateField={updateField}
            toggleAmenity={toggleAmenity}
          />
        ) : null}
        {currentStep === 3 ? (
          <LocationStep draft={draft} errors={errors} updateField={updateField} />
        ) : null}
        {currentStep === 4 ? (
          <PhotosStep
            photos={draft.photos}
            error={errors.photos}
            message={photoMessage}
            messageIsError={photoMessageIsError}
            onFiles={handlePhotoFiles}
            onRemove={removePhoto}
            onMove={movePhoto}
          />
        ) : null}
        {currentStep === 5 ? (
          <DescriptionStep
            draft={draft}
            errors={errors}
            updateField={updateField}
            toggleFeature={toggleFeature}
          />
        ) : null}
        {currentStep === 6 ? (
          <ReviewStep
            draft={draft}
            errors={errors}
            updateField={updateField}
            submission={submitted ? { listingId: submittedListingId ?? listingId, title: draft.title } : null}
          />
        ) : null}

        {submitted && draft.photos.some((p) => p.file && p.uploadStatus !== 'uploaded') ? (
          <div className="rounded-md border border-warning/30 bg-warning-container p-4 text-body-sm text-on-warning-container">
            <p className="font-title text-title-sm">Some photos are not uploaded</p>
            <p className="mt-1">The listing was submitted, but one or more selected photos still need upload. Failed uploads can be retried without creating another listing.</p>
            <div className="mt-3">
              <Button variant="secondary" onClick={() => { void handleRetryImageUploads() }} disabled={uploadingImages || submitting || saving}>
                {uploadingImages ? 'Uploading photos...' : 'Retry failed photo uploads'}
              </Button>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3">
            {!submitted ? (
              <Button
                variant="secondary"
                disabled={currentStep === 1 || submitting || saving}
                onClick={() => goToStep((currentStep - 1) as StepNumber)}
                className="px-5"
              >
                Previous
              </Button>
            ) : null}
            <p className="text-body-sm text-muted">
              {(submittedListingId ?? listingId) ? `Server listing ID: #${submittedListingId ?? listingId}` : 'Not saved to server yet.'}
            </p>
          </div>

          {submitted ? (
            <Link to="/seller/dashboard?tab=my-properties" className={cx('inline-flex items-center rounded bg-brand px-6 py-2 font-label text-label-lg text-on-brand', FOCUS_CLASS)}>
              Go to My Properties
            </Link>
          ) : (
            <Button type="submit" className="px-6" disabled={submitting || saving}>
              {nextLabel}
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}
