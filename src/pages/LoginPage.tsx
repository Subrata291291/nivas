import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { cx } from '../lib/cx'

type FormField = 'email' | 'password'

type FormValues = {
  email: string
  password: string
}

type FormErrors = Partial<Record<FormField, string>>

const INITIAL_VALUES: FormValues = {
  email: 'aarav.mehta@example.in',
  password: '••••••••••••',
}

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3.5 py-2.5 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const DEMO_MESSAGE = 'Demo only — no login was performed. Nothing was sent or saved.'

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

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null

  return (
    <p id={id} role="alert" className="text-body-sm text-error">
      {message}
    </p>
  )
}

export function LoginPage() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES)
  const [errors, setErrors] = useState<FormErrors>({})
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [showErrorPreview, setShowErrorPreview] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Sign In — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  function updateField(field: FormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setShowErrorPreview(false)
    setStatus(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const nextErrors = validateForm(values)
    setErrors(nextErrors)
    setShowErrorPreview(false)

    if (Object.keys(nextErrors).length > 0) {
      setStatus(null)
      return
    }

    setStatus(DEMO_MESSAGE)
  }

  const emailError = errors.email ?? (showErrorPreview ? 'Enter a valid email address' : undefined)
  const emailInvalid = Boolean(emailError)

  return (
    <Card className="flex flex-col gap-6 rounded-lg! p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-content">Sign in to Nivas</h1>
        <p className="text-body-md text-muted">
          Access your saved properties, inquiries, or listing dashboard.
        </p>
      </div>

      {showErrorPreview ? (
        <div
          id="login-error-banner"
          role="alert"
          className="flex items-start gap-2.5 rounded bg-error-container p-3.5 text-on-error-container"
        >
          <span className="material-symbols-outlined mt-0.5 shrink-0 text-title-md" aria-hidden="true">
            error
          </span>
          <div className="text-body-sm">
            <p className="font-title text-title-sm">Invalid email or password</p>
            <p>Check your credentials or reset your password to continue.</p>
          </div>
        </div>
      ) : null}

      <form noValidate className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Email address</span>
          <input
            id="login-email"
            type="email"
            required
            value={values.email}
            placeholder="you@example.in"
            autoComplete="email"
            aria-invalid={emailInvalid}
            aria-describedby={emailError ? 'login-email-error' : undefined}
            onChange={(event) => updateField('email', event.target.value)}
            className={cx(
              INPUT_CLASS,
              emailInvalid && 'border-error focus:border-error focus:ring-error',
            )}
          />
          <FieldError id="login-email-error" message={emailError} />
        </label>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="font-label text-label-md text-content">
              Password
            </label>
            <Link
              to="/auth/forgot-password"
              className="text-label-md font-label text-brand hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative flex items-center">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              value={values.password}
              placeholder="Enter your password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
              onChange={(event) => updateField('password', event.target.value)}
              className={cx(
                INPUT_CLASS,
                'pl-3.5 pr-11',
                errors.password && 'border-error focus:border-error focus:ring-error',
              )}
            />
            <button
              type="button"
              aria-label="Toggle password visibility"
              aria-pressed={showPassword}
              onClick={() => setShowPassword((current) => !current)}
              className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded text-muted transition-colors duration-state-change hover:text-content focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
          <FieldError id="login-password-error" message={errors.password} />
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-body-sm text-muted">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => {
                setRememberMe(event.target.checked)
                setStatus(null)
              }}
              className="rounded border-outline text-brand focus:ring-brand"
            />
            <span>Keep me signed in for 30 days</span>
          </label>
          <button
            id="preview-login-error"
            type="button"
            aria-pressed={showErrorPreview}
            onClick={() => {
              setShowErrorPreview((current) => !current)
              setStatus(null)
            }}
            className="text-label-md font-label text-muted underline hover:text-content focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {showErrorPreview ? 'Clear error' : 'Preview error'}
          </button>
        </div>

        <Button type="submit" className="w-full py-2.5">
          Sign in
        </Button>

        {status ? (
          <p
            role="status"
            className="rounded border border-border bg-surface-low p-3 text-body-sm text-muted"
          >
            {status}
          </p>
        ) : null}
      </form>

      <div className="border-t border-border pt-4 text-center text-body-sm text-muted">
        New to Nivas?
        <Link
          to="/auth/register"
          className="ml-1 font-label text-label-md text-brand hover:underline"
        >
          Create an account
        </Link>
      </div>
    </Card>
  )
}
