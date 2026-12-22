import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { cx } from '../lib/cx'

type FormField = 'newPassword' | 'confirmPassword'

type FormValues = {
  newPassword: string
  confirmPassword: string
}

type FormErrors = Partial<Record<FormField, string>>

const INITIAL_VALUES: FormValues = {
  newPassword: 'Nivas@2026',
  confirmPassword: 'Nivas@202',
}

const MISMATCH_MESSAGE = 'Passwords do not match. Re-enter to continue.'

const INITIAL_ERRORS: FormErrors = {
  confirmPassword: MISMATCH_MESSAGE,
}

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3.5 py-2.5 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

const DEMO_MESSAGE = 'Demo only — your password was not changed. Nothing was sent or saved.'

function hasMinimumLength(password: string) {
  return password.length >= 8
}

function hasUppercaseAndNumber(password: string) {
  return /[A-Z]/.test(password) && /\d/.test(password)
}

function validateForm(values: FormValues): FormErrors {
  const errors: FormErrors = {}

  if (!values.newPassword.trim()) {
    errors.newPassword = 'Enter your new password.'
  } else if (!hasMinimumLength(values.newPassword) || !hasUppercaseAndNumber(values.newPassword)) {
    errors.newPassword = 'Use at least 8 characters with an uppercase letter and a number.'
  }

  if (!values.confirmPassword.trim()) {
    errors.confirmPassword = 'Re-enter your new password.'
  } else if (values.newPassword !== values.confirmPassword) {
    errors.confirmPassword = MISMATCH_MESSAGE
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

function Requirement({ met, label }: { met: boolean; label: string }) {
  return (
    <div className={cx('flex items-center gap-2', met ? 'text-success' : 'text-muted')}>
      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
        {met ? 'check_circle' : 'radio_button_unchecked'}
      </span>
      <span>{label}</span>
    </div>
  )
}

export function ResetPasswordPage() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES)
  const [errors, setErrors] = useState<FormErrors>(INITIAL_ERRORS)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Reset Password — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  function updateField(field: FormField, value: string) {
    const nextValues: FormValues = { ...values, [field]: value }
    setValues(nextValues)
    setErrors((current) => {
      const nextErrors: FormErrors = { ...current, [field]: undefined }
      if (nextValues.confirmPassword && nextValues.newPassword !== nextValues.confirmPassword) {
        nextErrors.confirmPassword = MISMATCH_MESSAGE
      } else {
        nextErrors.confirmPassword = undefined
      }
      return nextErrors
    })
    setStatus(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const nextErrors = validateForm(values)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      setStatus(null)
      return
    }

    setStatus(DEMO_MESSAGE)
  }

  return (
    <Card className="flex flex-col gap-6 rounded-lg! p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-content">Set a new password</h1>
        <p className="text-body-md text-muted">
          Choose a strong password you haven&apos;t used on Nivas before.
        </p>
      </div>

      <form noValidate className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-pw" className="font-label text-label-md text-content">
            New password
          </label>
          <div className="relative flex items-center">
            <input
              id="new-pw"
              type={showNewPassword ? 'text' : 'password'}
              required
              value={values.newPassword}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.newPassword)}
              aria-describedby={errors.newPassword ? 'new-pw-err' : undefined}
              onChange={(event) => updateField('newPassword', event.target.value)}
              className={cx(
                INPUT_CLASS,
                'pl-3.5 pr-11',
                errors.newPassword && 'border-error focus:border-error focus:ring-error',
              )}
            />
            <button
              id="toggle-new-pw"
              type="button"
              aria-label="Toggle new password visibility"
              aria-pressed={showNewPassword}
              onClick={() => setShowNewPassword((current) => !current)}
              className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded text-muted transition-colors duration-state-change hover:text-content focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {showNewPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
          <FieldError id="new-pw-err" message={errors.newPassword} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="confirm-pw" className="font-label text-label-md text-content">
            Confirm new password
          </label>
          <div className="relative flex items-center">
            <input
              id="confirm-pw"
              type={showConfirmPassword ? 'text' : 'password'}
              required
              value={values.confirmPassword}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? 'confirm-pw-err' : undefined}
              onChange={(event) => updateField('confirmPassword', event.target.value)}
              className={cx(
                INPUT_CLASS,
                'pl-3.5 pr-11',
                errors.confirmPassword && 'border-error focus:border-error focus:ring-error',
              )}
            />
            <button
              id="toggle-confirm-pw"
              type="button"
              aria-label="Toggle confirm password visibility"
              aria-pressed={showConfirmPassword}
              onClick={() => setShowConfirmPassword((current) => !current)}
              className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded text-muted transition-colors duration-state-change hover:text-content focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {showConfirmPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
          <FieldError id="confirm-pw-err" message={errors.confirmPassword} />
        </div>

        <div className="flex flex-col gap-1.5 rounded border border-border bg-surface-low p-3.5 text-body-sm">
          <Requirement met={hasMinimumLength(values.newPassword)} label="At least 8 characters" />
          <Requirement
            met={hasUppercaseAndNumber(values.newPassword)}
            label="Contains uppercase letter and number"
          />
        </div>

        <Button type="submit" className="w-full py-2.5">
          Update password
        </Button>

        {status ? (
          <p
            id="reset-demo-status"
            role="status"
            className="rounded border border-border bg-surface-low p-3 text-body-sm text-muted"
          >
            {status}
          </p>
        ) : null}
      </form>
    </Card>
  )
}
