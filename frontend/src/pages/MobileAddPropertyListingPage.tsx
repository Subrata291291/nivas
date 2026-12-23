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
import type { FormErrors, ListingDraft, ListingPhoto, StepNumber, UpdateField } from '../components/add-property-listing/model'
import {
  MobileBasicInfoStep,
  MobileDescriptionStep,
  MobileDetailsStep,
  MobileLocationStep,
  MobilePhotosStep,
  MobileReviewStep,
} from '../components/add-property-listing/mobile-steps'
import { api } from '../api/client'
import { ApiError, type BrokerListingImageUploadResponse, type BrokerListingMutationRequest, type BrokerListingMutationResponse } from '../api/types'

const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png']
const MAX_PHOTO_BYTES = 10 * 1024 * 1024
const FOCUS_CLASS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'

function createDraft(): ListingDraft {
  return { ...INITIAL_DRAFT, title:'', propertyType:'', listingFor:'', askingPrice:'', reraId:'', bedrooms:'', bathrooms:'', carpetArea:'', floor:'', propertyAge:'', amenities:[], country:'India', state:'', city:'', locality:'', landmark:'', exactAddress:'', photos:[], description:'', features:[], confirmation:false }
}
function toBackendPropertyType(ui: ListingDraft['propertyType']): string {
  switch (ui) { case 'Apartment': return 'apartment'; case 'Independent Villa': return 'independent_house'; case 'Penthouse': return 'apartment'; case 'Commercial Office': return 'commercial'; case 'Residential Plot': return 'plot'; default: return '' }
}
function makeApproxMapCell(draft: ListingDraft): string {
  const parts = [draft.country || 'IN', draft.state, draft.city, draft.locality].map((p) => p.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')).filter(Boolean)
  const safe = (parts.join('_') || 'manual').replace(/[^A-Za-z0-9_\-:.]/g, '').slice(0, 32)
  return safe || 'manual'
}
function buildPayload(draft: ListingDraft): BrokerListingMutationRequest {
  const amount = parseInrAmount(draft.askingPrice)
  return {
    title: draft.title.trim(), description: draft.description.trim(), property_type: toBackendPropertyType(draft.propertyType),
    city: draft.city.trim(), area_locality: draft.locality.trim(), approx_map_cell: makeApproxMapCell(draft),
    price_minor_units: amount === null ? null : Math.round(amount * 100), currency_code: 'INR',
    details_json: { listing_for: draft.listingFor, rera_id: draft.reraId.trim(), bedrooms: draft.bedrooms, bathrooms: draft.bathrooms, carpet_area_sqft: draft.carpetArea.trim(), floor: draft.floor.trim(), property_age: draft.propertyAge, amenities: draft.amenities, country: draft.country, state: draft.state.trim(), landmark: draft.landmark.trim(), features: draft.features, ui_property_type: draft.propertyType, photos_count: draft.photos.length, photo_names: draft.photos.map((p)=>p.name).slice(0,20) },
  }
}

export function MobileAddPropertyListingPage() {
  const [draft, setDraft] = useState<ListingDraft>(createDraft)
  const [currentStep, setCurrentStep] = useState<StepNumber>(1)
  const [errors, setErrors] = useState<FormErrors>({})
  const [bannerVisible, setBannerVisible] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submittedListingId, setSubmittedListingId] = useState<number | null>(null)
  const [uploadingImages, setUploadingImages] = useState(false)
  const draftRef = useRef<ListingDraft>(draft)
  draftRef.current = draft
  const [draftBadgeVisible, setDraftBadgeVisible] = useState(false)
  const [photoMessage, setPhotoMessage] = useState<string | null>(null)
  const [photoMessageIsError, setPhotoMessageIsError] = useState(false)
  const [listingId, setListingId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const objectUrlsRef = useRef<Set<string>>(new Set())

  useEffect(() => { const previousTitle = document.title; document.title = 'Add Property (Mobile) — Nivas'; return () => { document.title = previousTitle } }, [])
  useEffect(() => { const urls = objectUrlsRef.current; return () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear() } }, [])

  const updateField = useCallback<UpdateField>((field, value) => { setDraft((c) => ({ ...c, [field]: value })); setErrors((c) => ({ ...c, [field]: undefined })); setSubmitted(false); setStatusError(null) }, [])
  const handlePhotoFiles = useCallback((files: File[]) => {
    if (files.length === 0) return
    const additions: ListingPhoto[] = []; const skipped: string[] = []
    files.forEach((file, index) => {
      if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) { skipped.push(`${file.name} (JPG or PNG only)`); return }
      if (file.size > MAX_PHOTO_BYTES) { skipped.push(`${file.name} (over 10 MB)`); return }
      const src = URL.createObjectURL(file); objectUrlsRef.current.add(src)
      additions.push({ id: `mobile-local-${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`, src, alt: file.name, name: file.name, isLocalPreview: true })
    })
    if (additions.length > 0) setDraft((c) => ({ ...c, photos: [...c.photos, ...additions] }))
    if (skipped.length > 0) setPhotoMessage(`Skipped ${skipped.length} file(s). Photo upload to server is not connected yet; previews are local only.`)
    else if (additions.length > 0) setPhotoMessage(`${additions.length} photo(s) added as local preview only. Photo upload/storage is not yet connected to a backend endpoint.`)
    else setPhotoMessage('No photos added. Use JPG or PNG images up to 10 MB each.')
    setPhotoMessageIsError(skipped.length > 0 || additions.length === 0)
    setErrors((c) => ({ ...c, photos: undefined })); setSubmitted(false)
  }, [])
  const removePhoto = useCallback((id: string) => { setDraft((c) => { const removed = c.photos.find((p)=>p.id===id); if (removed?.isLocalPreview) { URL.revokeObjectURL(removed.src); objectUrlsRef.current.delete(removed.src) } return { ...c, photos: c.photos.filter((p)=>p.id!==id) } }); setPhotoMessage(null); setSubmitted(false) }, [])
  const movePhoto = useCallback((id: string, direction: 'left'|'right') => { setDraft((c)=>{ const i=c.photos.findIndex((p)=>p.id===id); const t=i+(direction==='left'?-1:1); if(i<0||t<0||t>=c.photos.length) return c; const photos=[...c.photos]; const [p]=photos.splice(i,1); if(!p) return c; photos.splice(t,0,p); return {...c,photos} }); setSubmitted(false) }, [])

  function focusField(field: keyof ListingDraft) { window.requestAnimationFrame(() => { const el = document.getElementById(FIELD_IDS[field]); if (el instanceof HTMLElement) el.focus() }) }
  function showStepErrors(nextErrors: FormErrors, step: StepNumber) { setErrors(nextErrors); setBannerVisible(true); const field = firstNameForStep(step, nextErrors) ?? firstErrorField(nextErrors); if (field) focusField(field) }
  function goToStep(target: StepNumber) {
    if (target === currentStep) return
    if (target < currentStep) { setErrors({}); setBannerVisible(false); setCurrentStep(target); return }
    for (let step = currentStep; step < target; step += 1) { const nextStep = step as StepNumber; const nextErrors = validateStep(nextStep, draft); if (Object.keys(nextErrors).length > 0) { setCurrentStep(nextStep); showStepErrors(nextErrors, nextStep); return } }
    setErrors({}); setBannerVisible(false); setCurrentStep(target)
  }

  async function saveDraftToBackend(showBadge: boolean): Promise<number | null> {
    if (saving || submitting) return listingId
    setSaving(true); setStatusError(null)
    try {
      const payload = buildPayload(draft)
      if (listingId) { const res = await api.patch<BrokerListingMutationResponse>(`/broker/listings/${listingId}`, payload); const id = res?.data?.listing?.id ?? listingId; setListingId(id); if (showBadge) { setDraftBadgeVisible(true); setStatusMessage('Draft saved to server.') } return id }
      const res = await api.post<BrokerListingMutationResponse>('/broker/listings', payload); const id = res?.data?.listing?.id ?? null
      if (typeof id === 'number' && id > 0) { setListingId(id); if (showBadge) { setDraftBadgeVisible(true); setStatusMessage('Draft saved to server.') } return id }
      setStatusError('Listing was created but no listing ID was returned.'); return null
    } catch (err) { setStatusError(err instanceof ApiError ? err.message : 'Could not save listing.'); return null } finally { setSaving(false) }
  }
  function updatePhotoUpload(photoId: string, patch: Partial<ListingPhoto>) {
    setDraft((current) => ({ ...current, photos: current.photos.map((p) => (p.id === photoId ? { ...p, ...patch } : p)) }))
  }
  async function uploadPendingImages(targetListingId: number): Promise<{ uploaded: number; failed: number; remaining: number }> {
    const photos = draftRef.current.photos
    const pending = photos.filter((p) => p.file && p.uploadStatus !== 'uploaded' && p.uploadStatus !== 'uploading')
    if (pending.length === 0) { const failed = photos.filter((p)=>p.uploadStatus==='failed').length; return { uploaded: photos.filter((p)=>p.uploadStatus==='uploaded').length, failed, remaining: failed } }
    setUploadingImages(true)
    for (let index = 0; index < pending.length; index += 1) {
      const photo = pending[index]; const file = photo.file; if (!file) continue
      updatePhotoUpload(photo.id, { uploadStatus: 'uploading', uploadError: null })
      try {
        const form = new FormData(); form.append('file', file, file.name); form.append('alt_text', photo.alt || file.name)
        const sortOrder = Math.max(1, photos.findIndex((p) => p.id === photo.id) + 1); form.append('sort_order', String(sortOrder))
        const res = await api.postMultipart<BrokerListingImageUploadResponse>(`/broker/listings/${targetListingId}/images`, form)
        const image = res?.data?.image
        updatePhotoUpload(photo.id, { uploadStatus: 'uploaded', uploadError: null, serverImageId: typeof image?.id === 'number' ? image.id : photo.serverImageId ?? null, serverFileUrl: typeof image?.file_url === 'string' ? image.file_url : photo.serverFileUrl ?? null })
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Image upload failed.'
        updatePhotoUpload(photo.id, { uploadStatus: 'failed', uploadError: msg })
      }
    }
    setUploadingImages(false)
    const latest = draftRef.current.photos
    return { uploaded: latest.filter((p)=>p.uploadStatus==='uploaded').length, failed: latest.filter((p)=>p.uploadStatus==='failed').length, remaining: latest.filter((p)=>p.file && p.uploadStatus!=='uploaded').length }
  }
  async function handleRetryImageUploads() {
    const id = submittedListingId ?? listingId
    if (!id || uploadingImages) return
    setStatusError(null); setStatusMessage('Retrying failed photo uploads...')
    const result = await uploadPendingImages(id)
    if (result.failed > 0 || result.remaining > 0) { setStatusError(`Listing submitted for review, but ${result.failed || result.remaining} photo${(result.failed || result.remaining) === 1 ? '' : 's'} could not be uploaded. You can retry failed uploads.`); setStatusMessage(`Listing submitted (ID #${id}). ${result.uploaded} photo${result.uploaded === 1 ? '' : 's'} uploaded.`) }
    else { setStatusError(null); setStatusMessage(`Listing submitted (ID #${id}). All ${result.uploaded} photo${result.uploaded === 1 ? '' : 's'} uploaded for admin review.`) }
  }
  async function handleSaveDraft() {
    if (submitted) return
    const payload = buildPayload(draft); const missing: string[] = []
    if (!payload.title) missing.push('title'); if (!payload.description) missing.push('description'); if (!payload.property_type) missing.push('property type'); if (!payload.city) missing.push('city'); if (!payload.area_locality) missing.push('locality')
    if (missing.length > 0) { setStatusError(`Please fill required fields before saving: ${missing.join(', ')}.`); return }
    await saveDraftToBackend(true)
  }
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setStatusError(null); setStatusMessage(null)
    if (currentStep < 6) {
      const nextErrors = validateStep(currentStep, draft); if (Object.keys(nextErrors).length > 0) { showStepErrors(nextErrors, currentStep); return }
      const payload = buildPayload(draft); if (!saving && !submitting && !submitted && payload.title && payload.description && payload.property_type && payload.city && payload.area_locality) void saveDraftToBackend(false)
      setErrors({}); setBannerVisible(false); setCurrentStep((currentStep + 1) as StepNumber); return
    }
    const invalidStep = findFirstInvalidStep(draft); if (invalidStep !== null) { setCurrentStep(invalidStep); showStepErrors(validateStep(invalidStep, draft), invalidStep); return }
    if (submitting || saving || submitted) return
    setSubmitting(true)
    try {
      const payload = buildPayload(draft); let id = listingId
      if (id) { const res = await api.patch<BrokerListingMutationResponse>(`/broker/listings/${id}`, payload); id = res?.data?.listing?.id ?? id; setListingId(id) }
      else { const res = await api.post<BrokerListingMutationResponse>('/broker/listings', payload); id = res?.data?.listing?.id ?? null; if (typeof id === 'number' && id > 0) setListingId(id) }
      const confirmedId = typeof id === 'number' && id > 0 ? id : null
      if (!confirmedId) throw new Error('Listing was saved but no server listing ID was returned.')
      setErrors({}); setBannerVisible(false); setSubmittedListingId(confirmedId); setSubmitted(true); setStatusMessage(null); setStatusError(null)
      const pendingPhotos = draftRef.current.photos.filter((p) => p.file && p.uploadStatus !== 'uploaded')
      if (pendingPhotos.length > 0) {
        setStatusMessage(`Listing submitted. Uploading ${pendingPhotos.length} photo${pendingPhotos.length === 1 ? '' : 's'}...`)
        const result = await uploadPendingImages(confirmedId)
        if (result.failed > 0 || result.remaining > 0) { setStatusError(`Listing submitted for review, but ${result.failed || result.remaining} photo${(result.failed || result.remaining) === 1 ? '' : 's'} could not be uploaded. You can retry failed uploads.`); setStatusMessage(`Listing submitted (ID #${confirmedId}). ${result.uploaded} photo${result.uploaded === 1 ? '' : 's'} uploaded.`) }
        else { setStatusMessage(`Listing submitted (ID #${confirmedId}). All ${result.uploaded} photo${result.uploaded === 1 ? '' : 's'} uploaded for admin review.`) }
      } else {
        setStatusMessage(`Listing submitted for review (ID #${confirmedId}).`)
      }
    } catch (err) { setStatusError(err instanceof ApiError ? err.message : (err instanceof Error ? err.message : 'Could not submit listing.')) } finally { setSubmitting(false) }
  }

  const stepLabel = STEP_LABELS[currentStep - 1]
  const progress = Math.round((currentStep / 6) * 100)
  const nextLabel = currentStep < 6 ? `Next: ${STEP_LABELS[currentStep as Exclude<StepNumber, 6>]}` : (submitting ? 'Submitting...' : (submitted ? 'Submitted' : 'Submit for approval'))

  return (
    <div className="flex min-h-screen flex-col bg-page text-content">
      <header className="sticky top-[57px] z-20 -mx-4 border-b border-border bg-surface-lowest px-4">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <Link to="/seller/dashboard" className={cx('inline-flex items-center gap-1 font-label text-label-lg text-content hover:text-brand', FOCUS_CLASS)}>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_back</span>
            <span>Add property</span>
          </Link>
          <Button variant="secondary" size="sm" onClick={() => { void handleSaveDraft() }} disabled={saving || submitting || submitted}>{saving ? 'Saving...' : (submitted ? 'Submitted' : 'Save draft')}</Button>
        </div>
        <div className="flex flex-col gap-1.5 px-4 pb-3">
          <div className="flex items-center justify-between font-label text-label-md">
            <span className="text-brand">Step {currentStep} of 6 · {stepLabel}</span>
            <span className="text-muted">{progress}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
            <div className="h-full rounded-full bg-brand" style={{ width: `${progress}%` }} aria-hidden="true" />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-4 py-5">
        {statusError ? <div role="alert" className="rounded-md bg-error-container p-3 text-body-sm text-on-error-container">{statusError}</div> : null}
        {draftBadgeVisible && statusMessage ? <div role="status" className="rounded-md bg-success-container p-3 text-body-sm text-on-success-container">{statusMessage}</div> : null}
        {bannerVisible ? (
          <div role="alert" className="flex items-start justify-between gap-3 rounded-md bg-error-container p-3 text-on-error-container">
            <p className="text-body-sm">Complete required fields before continuing.</p>
            <button type="button" onClick={() => setBannerVisible(false)} className={cx('shrink-0 font-label text-label-md underline', FOCUS_CLASS)}>Dismiss</button>
          </div>
        ) : null}

        <form noValidate onSubmit={(e) => { void handleSubmit(e) }} className="flex flex-col gap-4">
          {currentStep === 1 ? <MobileBasicInfoStep draft={draft} errors={errors} updateField={updateField} /> : null}
          {currentStep === 2 ? <MobileDetailsStep draft={draft} errors={errors} updateField={updateField} /> : null}
          {currentStep === 3 ? <MobileLocationStep draft={draft} errors={errors} updateField={updateField} /> : null}
          {currentStep === 4 ? <MobilePhotosStep photos={draft.photos} error={errors.photos} message={photoMessage} messageIsError={photoMessageIsError} onFiles={handlePhotoFiles} onRemove={removePhoto} onMove={movePhoto} /> : null}
          {currentStep === 5 ? <MobileDescriptionStep draft={draft} errors={errors} updateField={updateField} /> : null}
          {currentStep === 6 ? <MobileReviewStep draft={draft} errors={errors} updateField={updateField} submission={submitted ? { listingId: submittedListingId ?? listingId, title: draft.title } : null} /> : null}
          {submitted && draft.photos.some((p) => p.file && p.uploadStatus !== 'uploaded') ? (
            <div className="rounded-md border border-warning/30 bg-warning-container p-4 text-body-sm text-on-warning-container">
              <p className="font-title text-title-sm">Some photos are not uploaded</p>
              <p className="mt-1">The listing was submitted, but one or more selected photos still need upload. You can retry without creating another listing.</p>
              <div className="mt-3"><Button variant="secondary" onClick={() => { void handleRetryImageUploads() }} disabled={uploadingImages || submitting || saving}>{uploadingImages ? 'Uploading photos...' : 'Retry failed photo uploads'}</Button></div>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 pt-2">
            {!submitted ? <Button variant="secondary" disabled={currentStep === 1 || submitting || saving} onClick={() => goToStep((currentStep - 1) as StepNumber)}>Previous</Button> : <span />}
            {submitted ? (
              <Link to="/seller/dashboard?tab=my-properties" className={cx('inline-flex items-center rounded bg-brand px-4 py-2 font-label text-label-md text-on-brand', FOCUS_CLASS)}>Go to My Properties</Link>
            ) : (
              <Button type="submit" disabled={submitting || saving}>{nextLabel}</Button>
            )}
          </div>
          <p className="text-body-sm text-muted">{(submittedListingId ?? listingId) ? `Server listing ID: #${submittedListingId ?? listingId}` : 'Not saved to server yet.'}</p>
        </form>
      </main>
    </div>
  )
}
