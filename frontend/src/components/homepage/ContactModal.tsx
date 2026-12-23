import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/Button'

type ContactModalProps = {
  propertyName: string | null
  onClose: () => void
}

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3 py-2 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

export function ContactModal({ propertyName, onClose }: ContactModalProps) {
  const [submitted, setSubmitted] = useState(false)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const isOpen = propertyName !== null

  useEffect(() => {
    if (!isOpen) return

    nameInputRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, propertyName, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-content/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-modal-title"
        aria-describedby="contact-modal-privacy"
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-lg border border-border bg-modal p-6 shadow-ambient-hover duration-surface-enter ease-surface-enter"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id="contact-modal-title" className="font-title text-title-lg text-content">
              Request private contact
            </h3>
            <p className="mt-0.5 text-body-sm text-muted">{propertyName}</p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors duration-state-change hover:bg-surface-low hover:text-content"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <p
          id="contact-modal-privacy"
          className="rounded border border-border bg-surface-low p-3 text-body-sm text-muted"
        >
          To protect owner privacy, direct phone numbers and exact unit addresses are shared only
          after an inquiry is verified.
        </p>

        {submitted ? (
          <p
            role="status"
            className="rounded bg-success-container/60 p-3 text-body-sm text-success"
          >
            Inquiry sent. Our verified representative will coordinate your introduction shortly.
          </p>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              setSubmitted(true)
            }}
          >
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-content">Your name</span>
              <input
                ref={nameInputRef}
                type="text"
                required
                placeholder="e.g., Priya Nair"
                className={INPUT_CLASS}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-content">Email address</span>
              <input
                type="email"
                required
                placeholder="priya@example.in"
                className={INPUT_CLASS}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-content">
                Preferred visit window
              </span>
              <select className={INPUT_CLASS} defaultValue="This weekend (Sat–Sun)">
                <option>This weekend (Sat–Sun)</option>
                <option>Weekday morning (10 AM – 1 PM)</option>
                <option>Weekday evening (4 PM – 7 PM)</option>
              </select>
            </label>

            <Button type="submit" className="mt-2 w-full">
              Send inquiry request
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
