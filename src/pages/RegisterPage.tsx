import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { cx } from '../lib/cx'

type AccountType = 'buyer' | 'seller' | 'broker'

type FormField = 'fullName' | 'email' | 'mobile' | 'rera' | 'password' | 'consent'

type FormValues = {
  fullName: string
  email: string
  mobile: string
  rera: string
  password: string
  consent: boolean
}

type FormErrors = Partial<Record<FormField, string>>

const ROLE_OPTIONS: ReadonlyArray<{ id: AccountType; label: string }> = [
  { id: 'buyer', label: 'Buyer' },
  { id: 'seller', label: 'Seller / Owner' },
  { id: 'broker', label: 'Broker / Agent' },
]

const INITIAL_VALUES: FormValues = {
  fullName: 'Aarav Mehta',
  email: 'aarav.mehta@example.in',
  mobile: '',
  rera: '',
  password: 'Nivas@2026',
  consent: true,
}

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3.5 py-2.5 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isStrongPassword(password: string) {
  return password.length >= 8 && /[A-Z]/.test(password) && /[^A-Za-z0-9]/.test(password)
}

function validateForm(values: FormValues, accountType: AccountType): FormErrors {
  const errors: FormErrors = {}

  if (!values.fullName.trim()) {
    errors.fullName = 'Enter your full name.'
  }

  if (!values.email.trim()) {
    errors.email = 'Enter your email address.'
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }

  if (!values.mobile.trim()) {
    errors.mobile = 'Enter your mobile number.'
  }

  if (accountType === 'broker' && !values.rera.trim()) {
    errors.rera = 'Enter your RERA registration ID.'
  }

  if (!isStrongPassword(values.password)) {
    errors.password = 'Use 8+ characters, an uppercase letter, and a symbol.'
  }

  if (!values.consent) {
    errors.consent = 'Agree to the Terms & Conditions and Privacy Policy to continue.'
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

export function RegisterPage() {
  const [accountType, setAccountType] = useState<AccountType>('buyer')
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES)
  const [errors, setErrors] = useState<FormErrors>({})
  const [showPassword, setShowPassword] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const roleButtonRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Create Account — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  function updateField<Field extends keyof FormValues>(field: Field, value: FormValues[Field]) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setStatus(null)
  }

  function selectAccountType(nextType: AccountType) {
    setAccountType(nextType)
    setErrors((current) => ({ ...current, rera: undefined }))
    setStatus(null)
  }

  function handleRoleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % ROLE_OPTIONS.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + ROLE_OPTIONS.length) % ROLE_OPTIONS.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = ROLE_OPTIONS.length - 1
    } else {
      return
    }

    event.preventDefault()
    selectAccountType(ROLE_OPTIONS[nextIndex].id)
    roleButtonRefs.current[nextIndex]?.focus()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const nextErrors = validateForm(values, accountType)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      setStatus(null)
      return
    }

    setStatus('Demo only — no account was created. Nothing was sent, saved, or verified.')
  }

  return (
    <Card className="flex flex-col gap-6 rounded-lg! p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-content">Create your Nivas account</h1>
        <p className="text-body-md text-muted">
          Choose your account type and complete your details.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="font-label text-label-md text-content">Account type</span>
        <div
          role="tablist"
          aria-label="Account type"
          className="grid grid-cols-3 gap-1 rounded border border-border bg-surface-low p-1"
        >
          {ROLE_OPTIONS.map((option, index) => {
            const selected = accountType === option.id

            return (
              <button
                key={option.id}
                ref={(element) => {
                  roleButtonRefs.current[index] = element
                }}
                type="button"
                role="tab"
                id={`register-account-type-${option.id}`}
                aria-selected={selected}
                aria-controls="register-account-details"
                tabIndex={selected ? 0 : -1}
                onClick={() => selectAccountType(option.id)}
                onKeyDown={(event) => handleRoleKeyDown(event, index)}
                className={cx(
                  'rounded px-2 py-2 font-label text-label-md transition-colors duration-state-change',
                  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                  selected
                    ? 'bg-brand text-on-brand'
                    : 'text-muted hover:text-content',
                )}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      <form
        id="register-account-details"
        role="tabpanel"
        aria-labelledby={`register-account-type-${accountType}`}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit}
      >
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Full name</span>
          <input
            type="text"
            required
            value={values.fullName}
            placeholder="Enter your full name"
            autoComplete="name"
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? 'register-full-name-error' : undefined}
            onChange={(event) => updateField('fullName', event.target.value)}
            className={cx(INPUT_CLASS, errors.fullName && 'border-error focus:border-error focus:ring-error')}
          />
          <FieldError id="register-full-name-error" message={errors.fullName} />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Email address</span>
            <input
              type="email"
              required
              value={values.email}
              placeholder="you@example.in"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'register-email-error' : undefined}
              onChange={(event) => updateField('email', event.target.value)}
              className={cx(INPUT_CLASS, errors.email && 'border-error focus:border-error focus:ring-error')}
            />
            <FieldError id="register-email-error" message={errors.email} />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Mobile number</span>
            <input
              type="tel"
              required
              value={values.mobile}
              placeholder="+91 98200 00000"
              autoComplete="tel"
              aria-invalid={Boolean(errors.mobile)}
              aria-describedby={errors.mobile ? 'register-mobile-error' : undefined}
              onChange={(event) => updateField('mobile', event.target.value)}
              className={cx(INPUT_CLASS, errors.mobile && 'border-error focus:border-error focus:ring-error')}
            />
            <FieldError id="register-mobile-error" message={errors.mobile} />
          </label>
        </div>

        {accountType === 'broker' ? (
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">RERA Registration ID</span>
            <input
              id="register-rera"
              type="text"
              required
              value={values.rera}
              placeholder="e.g., A51800012345"
              aria-invalid={Boolean(errors.rera)}
              aria-describedby={errors.rera ? 'register-rera-error' : 'register-rera-hint'}
              onChange={(event) => updateField('rera', event.target.value)}
              className={cx(
                INPUT_CLASS,
                'font-mono',
                errors.rera && 'border-error focus:border-error focus:ring-error',
              )}
            />
            <span id="register-rera-hint" className="text-body-sm text-muted">
              Required for accredited broker verification.
            </span>
            <FieldError id="register-rera-error" message={errors.rera} />
          </label>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="register-password" className="font-label text-label-md text-content">
            Create password
          </label>
          <div className="relative flex items-center">
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              required
              value={values.password}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'register-password-error' : 'register-password-hint'}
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
          {errors.password ? (
            <FieldError id="register-password-error" message={errors.password} />
          ) : (
            <p id="register-password-hint" className="flex items-center gap-2 text-body-sm text-success">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                check_circle
              </span>
              <span>Strong password: 8+ characters, uppercase &amp; symbol met</span>
            </p>
          )}
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 pt-1">
          <input
            type="checkbox"
            required
            checked={values.consent}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? 'register-consent-error' : undefined}
            onChange={(event) => updateField('consent', event.target.checked)}
            className="mt-0.5 rounded border-outline text-brand focus:ring-brand"
          />
          <span className="text-body-sm text-muted">
            I agree to the{' '}
            <Link to="/" className="text-brand hover:underline">
              Terms &amp; Conditions
            </Link>{' '}
            and{' '}
            <Link to="/" className="text-brand hover:underline">
              Privacy Policy
            </Link>
            , including Nivas&apos;s privacy-first inquiry guidelines.
          </span>
          <FieldError id="register-consent-error" message={errors.consent} />
        </label>

        <Button type="submit" className="mt-1 w-full py-2.5">
          Create account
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
    </Card>
  )
}
