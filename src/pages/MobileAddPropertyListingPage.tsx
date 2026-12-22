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
  MobileBasicInfoStep,
  MobileDescriptionStep,
  MobileDetailsStep,
  MobileLocationStep,
  MobilePhotosStep,
  MobileReviewStep,
} from '../components/add-property-listing/mobile-steps'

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

export function MobileAddPropertyListingPage() {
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
    document.title = 'Add Property (Mobile) — Nivas'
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
        id: `mobile-local-${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`,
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
    setDraft((current) => {
      const removed = current.photos.find((photo) => photo.id === id)
      if (removed?.isLocalPreview) {
        URL.revokeObjectURL(removed.src)
        objectUrlsRef.current.delete(removed.src)
      }
      return {
        ...current,
        photos: current.photos.filter((photo) => photo.id !== id),
      }
    })
    setPhotoMessage(null)
    setDemoSubmitted(false)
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

  const stepLabel = STEP_LABELS[currentStep - 1]
  const progress = Math.round((currentStep / 6) * 100)
  const nextLabel =
    currentStep < 6
      ? `Next: ${STEP_LABELS[currentStep as Exclude<StepNumber, 6>]}`
      : 'Submit for approval'

  return (
    <div className="flex min-h-screen flex-col bg-page text-content">
      <header className="sticky top-[57px] z-20 -mx-4 border-b border-border bg-surface-lowest px-4">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <Link
            to="/seller/dashboard"
            className={cx(
              'inline-flex items-center gap-1 font-label text-label-lg text-content hover:text-brand',
              FOCUS_CLASS,
            )}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Add property</span>
          </Link>
          <Button variant="secondary" size="sm" onClick={() => setDraftBadgeVisible(true)}>
            Save draft
          </Button>
        </div>

        <div className="flex flex-col gap-1.5 px-4 pb-3">
          <div className="flex items-center justify-between font-label text-label-md">
            <span className="text-brand">
              Step {currentStep} of 6 · {stepLabel}
            </span>
            <span className="tabular-nums text-muted">{progress}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Listing creation progress"
            aria-valuemin={1}
            aria-valuemax={6}
            aria-valuenow={currentStep}
            className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container"
          >
            <div
              className="h-full rounded-full bg-brand transition-all duration-state-change"
              style={{ width: `${(currentStep / 6) * 100}%` }}
            />
          </div>
        </div>

        {draftBadgeVisible ? (
          <p
            role="status"
            className="border-t border-border px-4 py-2 font-label text-label-md text-on-success-container"
          >
            Draft saved in this tab only
          </p>
        ) : null}
      </header>

      <div className="flex flex-1 flex-col gap-5 py-5 pb-8">
        {bannerVisible ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-md border border-border bg-error-container p-3.5 text-on-error-container"
          >
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined mt-0.5 shrink-0 text-title-md" aria-hidden="true">
                error
              </span>
              <div className="text-body-sm">
                <p className="font-title text-title-sm">Complete required fields before continuing</p>
                <p>At least 3 property photos and an exact private address are required.</p>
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
          id="mobile-add-property-form"
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-5"
        >
          {currentStep === 1 ? (
            <MobileBasicInfoStep draft={draft} errors={errors} updateField={updateField} />
          ) : null}
          {currentStep === 2 ? (
            <MobileDetailsStep draft={draft} errors={errors} updateField={updateField} />
          ) : null}
          {currentStep === 3 ? (
            <MobileLocationStep draft={draft} errors={errors} updateField={updateField} />
          ) : null}
          {currentStep === 4 ? (
            <MobilePhotosStep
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
            <MobileDescriptionStep draft={draft} errors={errors} updateField={updateField} />
          ) : null}
          {currentStep === 6 ? (
            <MobileReviewStep
              draft={draft}
              errors={errors}
              updateField={updateField}
              demoSubmitted={demoSubmitted}
            />
          ) : null}
        </form>

        <div className="sticky bottom-0 -mx-4 z-40 flex items-center justify-between gap-3 border-t border-border bg-surface-lowest px-4 py-3">
          <Button
            variant="secondary"
            disabled={currentStep === 1}
            onClick={() => goToStep((currentStep - 1) as StepNumber)}
            className="px-4"
          >
            Back
          </Button>
          <Button type="submit" form="mobile-add-property-form" className="flex-1">
            {nextLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
