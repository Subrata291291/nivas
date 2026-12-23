import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { cx } from '../lib/cx'
import { api } from '../api/client'
import { ApiError, type ApiMessageResponse, type PasswordResetRequestPayload } from '../api/types'

type FormField = 'email'

type FormValues = {
  email: string
}

type FormErrors = Partial<Record<FormField, string>>

const INITIAL_VALUES: FormValues = {
  email: '',
}

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3.5 py-2.5 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateForm(values: FormValues): FormErrors {
  const errors: FormErrors = {}

  if (!values.email.trim()) {
    errors.email = 'Enter your email address.'
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }

  return errors
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null

  return (
    <p id={id} role="alert" className="text-body-sm text-error">
      {message}
    </p>
  )
}

export function ForgotPasswordPage() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES)
  const [errors, setErrors] = useState<FormErrors>({})
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Forgot Password — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const nextErrors = validateForm(values)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      setStatus(null)
      setError(null)
      return
    }

    if (submitting) return
    setSubmitting(true)
    setStatus(null)
    setError(null)
    try {
      const payload: PasswordResetRequestPayload = { email: values.email.trim().toLowerCase() }
      const res = await api.post<ApiMessageResponse>('/broker/password/reset/request', payload)
      setStatus(res?.message || 'If the account is eligible, a password reset email will be sent.')
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'nivas_rate_limited' || err.status === 429) {
          setError('Too many requests. Please try again later.')
        } else if (err.isNetworkError) {
          setError('Network error. Please check your connection and try again.')
        } else {
          setError(err.message || 'Could not request a password reset. Please try again.')
        }
      } else {
        setError('Could not request a password reset. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="flex flex-col gap-6 rounded-lg! p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded bg-brand-soft text-on-brand-soft">
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            lock_reset
          </span>
        </span>
        <h1 className="mt-1 font-headline text-headline-md text-content">Forgot your password?</h1>
        <p className="text-body-md text-muted">
          Enter the email address associated with your Nivas account and we will send a secure reset
          link.
        </p>
      </div>

      <form noValidate id="forgot-form" className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Registered email address</span>
          <input
            id="forgot-email"
            type="email"
            required
            value={values.email}
            placeholder="you@example.com"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'forgot-email-error' : undefined}
            onChange={(event) => {
              setValues((current) => ({ ...current, email: event.target.value }))
              setErrors((current) => ({ ...current, email: undefined }))
              setStatus(null)
              setError(null)
            }}
            className={cx(
              INPUT_CLASS,
              errors.email && 'border-error focus:border-error focus:ring-error',
            )}
          />
          <FieldError id="forgot-email-error" message={errors.email} />
        </label>

        <Button id="send-reset-btn" type="submit" className="w-full py-2.5" disabled={submitting}>
          {submitting ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>

      {status ? (
        <div
          id="forgot-sent"
          role="status"
          className="flex items-start gap-2.5 rounded bg-success-container p-3.5 text-body-sm text-on-success-container"
        >
          <span className="material-symbols-outlined shrink-0 text-title-md" aria-hidden="true">
            mark_email_read
          </span>
          <span>{status}</span>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-body-sm text-error">{error}</p>
      ) : null}

      <div className="border-t border-border pt-4 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-label-lg font-label text-brand hover:underline"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to sign in</span>
        </Link>
      </div>
    </Card>
  )
}
