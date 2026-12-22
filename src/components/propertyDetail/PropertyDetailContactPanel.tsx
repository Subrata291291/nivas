import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { cx } from '../../lib/cx'

type PropertyDetailContactPanelProps = {
  seller: {
    role: string
    name: string
    kyc: boolean
  }
  propertyTitle: string
  variant?: 'panel' | 'sheet'
  onClose?: () => void
}

type InquiryMode = 'visit' | 'contact'

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3.5 py-2.5 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

const TABS: ReadonlyArray<{ id: InquiryMode; label: string }> = [
  { id: 'visit', label: 'Request Visit' },
  { id: 'contact', label: 'Contact Seller' },
]

export function PropertyDetailContactPanel({
  seller,
  propertyTitle,
  variant = 'panel',
  onClose,
}: PropertyDetailContactPanelProps) {
  const [mode, setMode] = useState<InquiryMode>('visit')
  const [submitted, setSubmitted] = useState(false)
  const nameInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (variant !== 'sheet') return

    nameInputRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [variant, onClose])

  const selectMode = (nextMode: InquiryMode) => {
    setMode(nextMode)
    setSubmitted(false)
  }

  if (variant === 'sheet') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Request property visit"
        className="fixed inset-0 z-50 flex flex-col justify-end bg-content/40"
      >
        <div className="flex flex-col gap-4 rounded-t-lg bg-surface-lowest p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-content">Request property visit</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors duration-state-change hover:bg-surface-low hover:text-content"
            >
              <span className="material-symbols-outlined text-title-md!" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {submitted ? (
            <p
              role="status"
              className="rounded bg-success-container p-3.5 text-body-sm text-on-success-container"
            >
              Demo only — your visit request for {propertyTitle} was captured in this browser
              session. No message was sent.
            </p>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault()
                setSubmitted(true)
              }}
            >
              <input
                ref={nameInputRef}
                type="text"
                required
                aria-label="Your full name"
                placeholder="Your full name"
                className={INPUT_CLASS}
              />
              <input
                type="email"
                required
                aria-label="Email address"
                placeholder="Email address"
                className={INPUT_CLASS}
              />
              <button
                type="submit"
                className="w-full rounded bg-brand py-3 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
              >
                Send inquiry request
              </button>
            </form>
          )}
        </div>
      </div>
    )
  }

  return (
    <Card elevated className="flex flex-col gap-5 p-6">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div>
          <span className="font-label text-label-md text-brand">{seller.role}</span>
          <p className="mt-0.5 font-title text-title-md text-content">{seller.name}</p>
        </div>
        {seller.kyc ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-1 font-label text-label-md text-on-success-container">
            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
              verified
            </span>
            <span>KYC</span>
          </span>
        ) : null}
      </div>

      <div
        role="tablist"
        aria-label="Inquiry type"
        className="grid grid-cols-2 rounded border border-border bg-surface-low p-1"
      >
        {TABS.map((tab) => {
          const isSelected = mode === tab.id
          return (
            <button
              key={tab.id}
              id={`detail-inquiry-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls="detail-inquiry-form"
              onClick={() => selectMode(tab.id)}
              className={cx(
                'rounded py-2 font-label text-label-md transition-colors duration-state-change',
                isSelected
                  ? 'bg-brand text-on-brand'
                  : 'text-muted hover:text-content',
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {submitted ? (
        <p
          role="status"
          className="rounded bg-success-container p-3.5 text-body-sm text-on-success-container"
        >
          Demo only — your {mode === 'visit' ? 'visit' : 'contact'} request for {propertyTitle} was
          captured in this browser session. No message was sent.
        </p>
      ) : (
        <form
          id="detail-inquiry-form"
          role="tabpanel"
          aria-labelledby={`detail-inquiry-tab-${mode}`}
          className="flex flex-col gap-3.5"
          onSubmit={(event) => {
            event.preventDefault()
            setSubmitted(true)
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Full name</span>
            <input
              type="text"
              required
              placeholder="e.g., Rohan Kulkarni"
              className={INPUT_CLASS}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Email address</span>
            <input
              type="email"
              required
              placeholder="rohan@example.in"
              className={INPUT_CLASS}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Preferred visit window</span>
            <select className={INPUT_CLASS} defaultValue="Saturday, 10:00 AM – 1:00 PM">
              <option>Saturday, 10:00 AM – 1:00 PM</option>
              <option>Sunday, 4:00 PM – 6:30 PM</option>
              <option>Weekday Evening (5:00 PM – 7:00 PM)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Message (optional)</span>
            <textarea
              rows={3}
              placeholder="I am interested in scheduling a private walkthrough of this 3 BHK residence."
              className={`${INPUT_CLASS} py-2`}
            />
          </label>

          <Button type="submit" className="mt-1 w-full py-3">
            {mode === 'visit' ? 'Request property visit' : 'Request private contact'}
          </Button>
        </form>
      )}

      <div className="flex items-start gap-2.5 rounded border border-border bg-surface-low p-3.5">
        <span
          className="material-symbols-outlined mt-0.5 shrink-0 text-title-md text-brand"
          aria-hidden="true"
        >
          shield_person
        </span>
        <p className="text-body-sm text-muted">
          Privacy protected: Seller phone numbers and exact unit addresses are never exposed
          publicly. Inquiries are free for buyers.
        </p>
      </div>
    </Card>
  )
}
