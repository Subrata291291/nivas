import { useEffect, useRef, useState } from 'react'
import type { ClipboardEvent, FormEvent, KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { cx } from '../lib/cx'

const CODE_LENGTH = 6
const INITIAL_CODE: readonly string[] = ['4', '8', '2', '', '', '']
const DEMO_EMAIL = 'aarav.mehta@example.in'

const COMPLETE_CODE_ERROR = 'Enter all 6 digits to continue.'
const ERROR_ID = 'verification-code-error'

const VERIFY_DEMO_MESSAGE = 'Demo only — no code was verified and no email was sent.'
const RESEND_DEMO_MESSAGE = 'Demo only — no email was sent.'

const OTP_CLASS =
  'h-12 w-full rounded bg-surface-lowest text-center font-mono text-title-lg text-content focus:ring-1 focus:ring-brand'

function isCompleteCode(code: readonly string[]) {
  return code.length === CODE_LENGTH && code.every((digit) => /^\d$/.test(digit))
}

export function EmailVerificationPage() {
  const [code, setCode] = useState<string[]>([...INITIAL_CODE])
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Verify Your Email — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  function focusDigit(index: number) {
    inputRefs.current[Math.max(0, Math.min(index, CODE_LENGTH - 1))]?.focus()
  }

  function setDigit(index: number, value: string) {
    setCode((current) => {
      const next = [...current]
      next[index] = value
      return next
    })
    setError(null)
    setStatus(null)
  }

  function handleChange(index: number, rawValue: string) {
    const numericValue = rawValue.replace(/\D/g, '')

    if (!numericValue) {
      setDigit(index, '')
      return
    }

    setDigit(index, numericValue[numericValue.length - 1] ?? '')
    if (index < CODE_LENGTH - 1) focusDigit(index + 1)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Backspace') {
      event.preventDefault()
      if (code[index]) {
        setDigit(index, '')
      } else if (index > 0) {
        setDigit(index - 1, '')
        focusDigit(index - 1)
      }
      return
    }

    if (event.key === 'Delete') {
      event.preventDefault()
      setDigit(index, '')
      return
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      focusDigit(index - 1)
      return
    }

    if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      event.preventDefault()
      focusDigit(index + 1)
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      focusDigit(0)
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      focusDigit(CODE_LENGTH - 1)
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '')
    if (!pasted) return

    event.preventDefault()
    setCode((current) => {
      const next = [...current]
      for (let offset = 0; offset < pasted.length && index + offset < CODE_LENGTH; offset += 1) {
        next[index + offset] = pasted[offset] ?? ''
      }
      return next
    })
    setError(null)
    setStatus(null)
    focusDigit(index + Math.min(pasted.length, CODE_LENGTH - index) - 1)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!isCompleteCode(code)) {
      setError(COMPLETE_CODE_ERROR)
      setStatus(null)
      const firstEmpty = code.findIndex((digit) => !/^\d$/.test(digit))
      focusDigit(firstEmpty === -1 ? 0 : firstEmpty)
      return
    }

    setError(null)
    setStatus(VERIFY_DEMO_MESSAGE)
  }

  function handleResend() {
    setError(null)
    setStatus(RESEND_DEMO_MESSAGE)
  }

  return (
    <Card className="flex flex-col gap-6 rounded-lg! p-6 text-center shadow-sm sm:p-8">
      <div className="flex flex-col items-center gap-2">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-on-brand-soft">
          <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
            mark_email_unread
          </span>
        </span>
        <h1 id="verification-heading" className="mt-1 font-headline text-headline-md text-content">
          Verify your email
        </h1>
        <p className="text-body-md text-muted">
          We sent a 6-digit verification code to{' '}
          <span className="font-title text-content">{DEMO_EMAIL}</span>.
        </p>
      </div>

      <form
        noValidate
        aria-labelledby="verification-heading"
        className="flex flex-col gap-5"
        onSubmit={handleSubmit}
      >
        <div
          role="group"
          aria-label="6-digit verification code"
          aria-describedby={error ? ERROR_ID : undefined}
          className="grid grid-cols-6 gap-2"
        >
          {code.map((digit, index) => (
            <input
              key={index}
              id={`verification-digit-${index + 1}`}
              ref={(element) => {
                inputRefs.current[index] = element
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              required
              value={digit}
              aria-label={`Digit ${index + 1}`}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? ERROR_ID : undefined}
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              onChange={(event) => handleChange(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              onPaste={(event) => handlePaste(event, index)}
              className={cx(
                OTP_CLASS,
                error
                  ? 'border border-error focus:border-error focus:ring-error'
                  : index < 3
                    ? 'border border-brand'
                    : 'border border-border',
              )}
            />
          ))}
        </div>

        {error ? (
          <p id={ERROR_ID} role="alert" className="text-body-sm text-error">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="w-full py-2.5">
          Verify &amp; continue
        </Button>

        {status ? (
          <p
            id="verification-status"
            role="status"
            className="rounded border border-border bg-surface-low p-3 text-body-sm text-muted"
          >
            {status}
          </p>
        ) : null}
      </form>

      <div className="flex flex-col gap-2 border-t border-border pt-4 text-body-sm text-muted">
        <p>
          Didn&apos;t receive the code?
          <button
            id="resend-code"
            type="button"
            onClick={handleResend}
            className="ml-1 font-label text-label-md text-brand hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Resend code
          </button>
        </p>
        <Link
          id="different-email"
          to="/auth/register"
          className="font-label text-label-md text-muted hover:text-content focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Use a different email address
        </Link>
      </div>
    </Card>
  )
}
