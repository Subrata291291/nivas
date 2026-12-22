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

const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png']
const MAX_PHOTO_BYTES = 10 * 1024 * 1024
const FOCUS_CLASS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'

function createDraft(): ListingDraft {
  return {
    ...INITIAL_DRAFT,
    amenities: [...INITIAL_DRAFT.amenities],
    features: [...INITIAL_DRAFT.features],
    photos: INITIAL_DRAFT.photos.map((photo) => ({ ...photo })),
  }
}

export function AddPropertyListingPage() {
  const [draft, setDraft] = useState<ListingDraft>(createDraft)
  const [currentStep, setCurrentStep] = useState<StepNumber>(1)
  const [errors, setErrors] = useState<FormErrors>({})
  const [bannerVisible, setBannerVisible] = useState(false)
  const [demoSubmitted, setDemoSubmitted] = useState(false)
  const [draftBadgeVisible, setDraftBadgeVisible] = useState(false)
  const [photoMessage, setPhotoMessage] = useState<string | null>(null)
  const [photoMessageIsError, setPhotoMessageIsError] = useState(false)
  const objectUrlsRef = useRef<Set<string>>(new Set())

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
    setDemoSubmitted(false)
  }, [])

  const toggleAmenity = useCallback((amenity: string) => {
    setDraft((current) => ({
      ...current,
      amenities: current.amenities.includes(amenity)
        ? current.amenities.filter((item) => item !== amenity)
        : [...current.amenities, amenity],
    }))
    setDemoSubmitted(false)
  }, [])

  const toggleFeature = useCallback((feature: string) => {
    setDraft((current) => ({
      ...current,
      features: current.features.includes(feature)
        ? current.features.filter((item) => item !== feature)
        : [...current.features, feature],
    }))
    setDemoSubmitted(false)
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
      })
    })

    if (additions.length > 0) {
      setDraft((current) => ({ ...current, photos: [...current.photos, ...additions] }))
    }

    if (skipped.length > 0) {
      const preview = skipped.slice(0, 2).join(', ')
      setPhotoMessage(
        `Skipped ${skipped.length} file${skipped.length === 1 ? '' : 's'}: ${preview}${
          skipped.length > 2 ? '…' : ''
        }`,
      )
      setPhotoMessageIsError(true)
    } else if (additions.length > 0) {
      setPhotoMessage(
        `${additions.length} photo${additions.length === 1 ? '' : 's'} added to this browser preview only. Nothing was uploaded or saved.`,
      )
      setPhotoMessageIsError(false)
    } else {
      setPhotoMessage('No photos added. Use JPG or PNG images up to 10 MB each.')
      setPhotoMessageIsError(true)
    }

    setErrors((current) => ({ ...current, photos: undefined }))
    setDemoSubmitted(false)
  }, [])

  const removePhoto = useCallback((id: string) => {
    const removed = draft.photos.find((photo) => photo.id === id)
    if (removed?.isLocalPreview) {
      URL.revokeObjectURL(removed.src)
      objectUrlsRef.current.delete(removed.src)
    }
    setDraft((current) => ({
      ...current,
      photos: current.photos.filter((photo) => photo.id !== id),
    }))
    setPhotoMessage(null)
    setDemoSubmitted(false)
  }, [draft.photos])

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
    setDemoSubmitted(false)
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (currentStep < 6) {
      const nextErrors = validateStep(currentStep, draft)
      if (Object.keys(nextErrors).length > 0) {
        showStepErrors(nextErrors, currentStep)
        return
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

    setErrors({})
    setBannerVisible(false)
    setDemoSubmitted(true)
  }

  const nextLabel =
    currentStep < 6
      ? `Next: ${STEP_LABELS[currentStep as Exclude<StepNumber, 6>]}`
      : 'Submit for approval'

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
              Draft saved in this tab only
            </span>
          ) : null}
          <Button variant="secondary" size="sm" onClick={() => setDraftBadgeVisible(true)}>
            Save draft
          </Button>
        </div>
      </div>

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
        onSubmit={handleSubmit}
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
            demoSubmitted={demoSubmitted}
          />
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              disabled={currentStep === 1}
              onClick={() => goToStep((currentStep - 1) as StepNumber)}
              className="px-5"
            >
              Previous
            </Button>
            <button
              type="button"
              onClick={() => setBannerVisible(true)}
              className={cx(
                'font-label text-label-md text-muted underline hover:text-content',
                FOCUS_CLASS,
              )}
            >
              Preview validation error
            </button>
          </div>

          <Button type="submit" className="px-6">
            {nextLabel}
          </Button>
        </div>
      </form>
    </div>
  )
}
