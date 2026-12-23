import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { cx } from '../lib/cx'
import { useAuth } from '../app/providers/auth/AuthContext'
import { ApiError } from '../api/types'

type FormField = 'email' | 'password'

type FormValues = {
  email: string
  password: string
}

type FormErrors = Partial<Record<FormField, string>>

const INITIAL_VALUES: FormValues = {
  email: '',
  password: '',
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

  if (!values.password.trim()) {
    errors.password = 'Enter your password.'
  }

  return errors
}

function hasErrors(errors: FormErrors) {
  return Object.values(errors).some(Boolean)
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null

  return (
    <p id={id} role="alert" className="text-body-sm text-error">
      {message}
    </p>
  )
}

function loginErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.code === 'nivas_auth_invalid') {
      return 'Sign-in failed. Check your details, or make sure your email is verified and your account is active.'
    }
    if (err.status === 429 || err.code === 'nivas_rate_limited') {
      return 'Too many sign-in attempts. Please try again later.'
    }
    if (err.status === 400) {
      return err.message || 'Please check your sign-in details and try again.'
    }
    if (err.isNetworkError) {
      return 'Network error. Please check your connection and try again.'
    }
    return err.message || 'Sign-in could not be completed. Please try again.'
  }
  return 'Sign-in could not be completed. Please try again.'
}

export function LoginPage() {
  const { login, status } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES)
  const [errors, setErrors] = useState<FormErrors>({})
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Sign in to Nivas — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    if (status === 'authenticated') {
      const from = (location.state as { from?: string } | null)?.from
      navigate(from || '/seller/dashboard', { replace: true })
    }
  }, [status, navigate, location.state])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit()
  }

  async function submit() {
    const nextErrors = validateForm(values)
    setErrors(nextErrors)

    if (hasErrors(nextErrors)) {
      setStatusMessage(null)
      return
    }

    setSubmitting(true)
    setStatusMessage(null)
    try {
      await login(values.email.trim(), values.password)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from || '/seller/dashboard', { replace: true })
    } catch (err) {
      setStatusMessage(loginErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="flex flex-col gap-6 rounded-lg! p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded bg-brand-soft text-on-brand-soft">
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            lock_open
          </span>
        </span>
        <h1 className="mt-1 font-headline text-headline-md text-content">Welcome back to Nivas</h1>
        <p className="text-body-md text-muted">Sign in to manage your saved homes and listings.</p>
      </div>

      <form noValidate id="login-form" className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Email address</span>
          <input
            id="login-email"
            type="email"
            required
            value={values.email}
            placeholder="you@example.com"
            autoComplete="username"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            onChange={(event) => {
              setValues((current) => ({ ...current, email: event.target.value }))
              setErrors((current) => ({ ...current, email: undefined }))
              setStatusMessage(null)
            }}
            className={cx(
              INPUT_CLASS,
              errors.email && 'border-error focus:border-error focus:ring-error',
            )}
          />
          <FieldError id="login-email-error" message={errors.email} />
        </label>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="login-password" className="font-label text-label-md text-content">
              Password
            </label>
            <Link to="/forgot-password" className="font-label text-label-md text-brand hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            required
            value={values.password}
            placeholder="Enter your password"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            onChange={(event) => {
              setValues((current) => ({ ...current, password: event.target.value }))
              setErrors((current) => ({ ...current, password: undefined }))
              setStatusMessage(null)
            }}
            className={cx(
              INPUT_CLASS,
              errors.password && 'border-error focus:border-error focus:ring-error',
            )}
          />
          <FieldError id="login-password-error" message={errors.password} />
        </div>

        <Button id="login-btn" type="submit" className="w-full py-2.5" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in securely'}
        </Button>
      </form>

      {statusMessage ? (
        <p role="status" aria-live="polite" className="text-body-sm text-error">
          {statusMessage}
        </p>
      ) : null}

      <p className="text-center text-body-sm text-muted">
        New to Nivas?{' '}
        <Link to="/register" className="font-medium text-brand hover:underline">
          Create an account
        </Link>
      </p>
    </Card>
  )
}
