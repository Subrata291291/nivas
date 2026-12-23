import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { cx } from '../lib/cx'
import { api } from '../api/client'
import { ApiError, type ApiMessageResponse, type BrokerRegisterRequest } from '../api/types'

type AccountType = 'buyer' | 'seller' | 'broker'

type FormField =
  | 'agencyName'
  | 'officeAddress'
  | 'email'
  | 'phone'
  | 'password'
  | 'passwordConfirmation'
  | 'acceptedTerms'

type FormValues = {
  agencyName: string
  officeAddress: string
  email: string
  phone: string
  password: string
  passwordConfirmation: string
  acceptedTerms: boolean
}

type FormErrors = Partial<Record<FormField, string>>

// Documented in Phase 37.2 broker registration contract example (terms_version: "v1").
// Owner should confirm if a different legal terms version is required.
const BROKER_TERMS_VERSION = 'v1'

const ROLE_OPTIONS: ReadonlyArray<{ id: AccountType; label: string }> = [
  { id: 'buyer', label: 'Buyer' },
  { id: 'seller', label: 'Seller / Owner' },
  { id: 'broker', label: 'Broker / Agent' },
]

const INITIAL_VALUES: FormValues = {
  agencyName: '',
  officeAddress: '',
  email: '',
  phone: '',
  password: '',
  passwordConfirmation: '',
  acceptedTerms: false,
}

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3.5 py-2.5 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalizePhone(value: string): string {
  return value.replace(/[^\d+]/g, '').trim()
}

function isValidPhone(value: string): boolean {
  const normalized = normalizePhone(value)
  return /^\+?[0-9]{10,15}$/.test(normalized)
}

function hasStrongPassword(value: string): boolean {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value)
}

function validateForm(values: FormValues): FormErrors {
  const errors: FormErrors = {}

  if (!values.agencyName.trim()) {
    errors.agencyName = 'Enter your agency or full name.'
  } else if (values.agencyName.trim().length > 190) {
    errors.agencyName = 'Agency name is too long.'
  }

  if (!values.officeAddress.trim()) {
    errors.officeAddress = 'Enter your office address.'
  } else if (values.officeAddress.trim().length > 500) {
    errors.officeAddress = 'Office address is too long.'
  }

  if (!values.email.trim()) {
    errors.email = 'Enter your email address.'
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }

  if (!values.phone.trim()) {
    errors.phone = 'Enter your mobile number.'
  } else if (!isValidPhone(values.phone)) {
    errors.phone = 'Enter a valid mobile number (10-15 digits).'
  }

  if (!values.password.trim()) {
    errors.password = 'Create a password.'
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.'
  } else if (values.password.length > 128) {
    errors.password = 'Password is too long.'
  } else if (!hasStrongPassword(values.password)) {
    errors.password = 'Use at least 8 characters with a letter and a number.'
  }

  if (!values.passwordConfirmation.trim()) {
    errors.passwordConfirmation = 'Confirm your password.'
  } else if (values.password !== values.passwordConfirmation) {
    errors.passwordConfirmation = 'Passwords do not match.'
  }

  if (!values.acceptedTerms) {
    errors.acceptedTerms = 'You must agree to the terms to continue.'
  }

  return errors
}

function firstErrorField(errors: FormErrors): FormField | null {
  const order: FormField[] = [
    'agencyName',
    'officeAddress',
    'email',
    'phone',
    'password',
    'passwordConfirmation',
    'acceptedTerms',
  ]
  return order.find((field) => Boolean(errors[field])) ?? null
}

function mapServerError(err: unknown): { fieldErrors: FormErrors; message: string | null } {
  if (!(err instanceof ApiError)) {
    return { fieldErrors: {}, message: 'Registration could not be completed. Please try again.' }
  }

  const fieldErrors: FormErrors = {}
  const code = err.code
  const msg = err.message

  if (code === 'nivas_invalid_email' || code === 'nivas_email_unavailable') {
    fieldErrors.email = msg
  } else if (code === 'nivas_invalid_phone' || code === 'nivas_phone_unavailable') {
    fieldErrors.phone = msg
  } else if (code === 'nivas_invalid_password' || code === 'nivas_weak_password') {
    fieldErrors.password = msg
  } else if (code === 'nivas_password_mismatch') {
    fieldErrors.passwordConfirmation = msg
  } else if (code === 'nivas_invalid_agency_name') {
    fieldErrors.agencyName = msg
  } else if (code === 'nivas_invalid_office_address') {
    fieldErrors.officeAddress = msg
  } else if (code === 'nivas_terms_required' || code === 'nivas_invalid_terms_version') {
    fieldErrors.acceptedTerms = msg
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors, message: null }
  }

  if (code === 'nivas_rate_limited' || err.status === 429) {
    return { fieldErrors: {}, message: 'Too many registration attempts. Please try again later.' }
  }
  if (err.isNetworkError) {
    return { fieldErrors: {}, message: 'Network error. Please check your connection and try again.' }
  }
  return { fieldErrors: {}, message: msg || 'Registration could not be completed. Please try again.' }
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
  const navigate = useNavigate()
  const [selectedRole, setSelectedRole] = useState<AccountType>('broker')
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES)
  const [errors, setErrors] = useState<FormErrors>({})
  const [status, setStatus] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Create Your Account — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  function updateField<Field extends keyof FormValues>(field: Field, value: FormValues[Field]) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setStatus(null)
    setSubmitted(false)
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
    setSelectedRole(ROLE_OPTIONS[nextIndex].id)
    tabRefs.current[nextIndex]?.focus()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (selectedRole !== 'broker') {
      setStatus('Buyer and Seller registration is not available yet. Broker registration is currently supported.')
      return
    }

    const nextErrors = validateForm(values)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      setStatus(null)
      const field = firstErrorField(nextErrors)
      const targetId =
        field === 'agencyName'
          ? 'register-agency-name'
          : field === 'officeAddress'
            ? 'register-office-address'
            : field === 'email'
              ? 'register-email'
              : field === 'phone'
                ? 'register-mobile'
                : field === 'password'
                  ? 'register-password'
                  : field === 'passwordConfirmation'
                    ? 'register-password-confirmation'
                    : 'register-consent'
      document.getElementById(targetId)?.focus()
      return
    }

    if (submitting) return

    const payload: BrokerRegisterRequest = {
      email: values.email.trim(),
      phone: normalizePhone(values.phone),
      password: values.password,
      password_confirmation: values.passwordConfirmation,
      agency_name: values.agencyName.trim(),
      office_address: values.officeAddress.trim(),
      accepted_terms: true,
      terms_version: BROKER_TERMS_VERSION,
    }

    setSubmitting(true)
    setStatus(null)
    try {
      const res = await api.post<ApiMessageResponse>('/broker/register', payload)
      setSubmitted(true)
      setStatus(res?.message || 'Registration received. Email verification is required before login.')
      navigate('/verify-email', {
        replace: false,
        state: { email: payload.email, registered: true, message: res?.message || null },
      })
    } catch (err) {
      const mapped = mapServerError(err)
      setErrors(mapped.fieldErrors)
      setStatus(mapped.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="flex flex-col gap-6 rounded-lg! p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-content">Create your Nivas account</h1>
        <p className="text-body-md text-muted">
          Join the trusted marketplace for premium real estate across India.
        </p>
      </div>

      <div role="radiogroup" aria-label="Account role" className="flex border-b border-border">
        {ROLE_OPTIONS.map((option, index) => {
          const isSelected = selectedRole === option.id

          return (
            <button
              key={option.id}
              ref={(element) => {
                tabRefs.current[index] = element
              }}
              type="button"
              role="radio"
              id={`role-${option.id}`}
              aria-checked={isSelected}
              aria-label={option.label}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => {
                setSelectedRole(option.id)
                setStatus(null)
                setErrors({})
              }}
              onKeyDown={(event) => handleRoleKeyDown(event, index)}
              className={cx(
                'flex-1 border-b-2 px-2 py-3 text-center font-label text-label-md transition-colors duration-state-change sm:px-3 sm:text-label-lg',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                isSelected
                  ? 'border-brand font-semibold text-brand'
                  : 'border-transparent text-muted hover:text-content',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      <form noValidate id="register-form" className="flex flex-col gap-4" onSubmit={handleSubmit}>
        {selectedRole !== 'broker' ? (
          <div className="rounded-md border border-border bg-surface-low px-4 py-3 text-body-sm text-muted" role="status">
            {selectedRole === 'buyer' ? 'Buyer' : 'Seller / Owner'} registration is not available yet. Please select Broker / Agent to create an account now.
          </div>
        ) : null}

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">
            {selectedRole === 'broker' ? 'Agency name' : 'Full name'}
          </span>
          <input
            id="register-agency-name"
            type="text"
            required={selectedRole === 'broker'}
            value={values.agencyName}
            placeholder={selectedRole === 'broker' ? 'Your agency name' : 'Your name'}
            autoComplete="organization"
            aria-invalid={Boolean(errors.agencyName)}
            aria-describedby={errors.agencyName ? 'register-agency-name-error' : undefined}
            onChange={(event) => updateField('agencyName', event.target.value)}
            className={cx(
              INPUT_CLASS,
              errors.agencyName && 'border-error focus:border-error focus:ring-error',
            )}
          />
          <FieldError id="register-agency-name-error" message={errors.agencyName} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Office address</span>
          <input
            id="register-office-address"
            type="text"
            required={selectedRole === 'broker'}
            value={values.officeAddress}
            placeholder="Office address"
            autoComplete="street-address"
            aria-invalid={Boolean(errors.officeAddress)}
            aria-describedby={errors.officeAddress ? 'register-office-address-error' : undefined}
            onChange={(event) => updateField('officeAddress', event.target.value)}
            className={cx(
              INPUT_CLASS,
              errors.officeAddress && 'border-error focus:border-error focus:ring-error',
            )}
          />
          <FieldError id="register-office-address-error" message={errors.officeAddress} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Email address</span>
          <input
            id="register-email"
            type="email"
            required
            value={values.email}
            placeholder="you@example.com"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            onChange={(event) => updateField('email', event.target.value)}
            className={cx(
              INPUT_CLASS,
              errors.email && 'border-error focus:border-error focus:ring-error',
            )}
          />
          <FieldError id="register-email-error" message={errors.email} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Mobile number</span>
          <div className="flex">
            <span className="inline-flex items-center rounded-l border border-r-0 border-border bg-surface-low px-3 font-body text-body-md text-muted">
              +91
            </span>
            <input
              id="register-mobile"
              type="tel"
              required={selectedRole === 'broker'}
              value={values.phone}
              placeholder="98765 43210"
              autoComplete="tel"
              inputMode="tel"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? 'register-mobile-error' : undefined}
              onChange={(event) => updateField('phone', event.target.value)}
              className={cx(
                INPUT_CLASS,
                'rounded-l-none',
                errors.phone && 'border-error focus:border-error focus:ring-error',
              )}
            />
          </div>
          <FieldError id="register-mobile-error" message={errors.phone} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Password</span>
          <input
            id="register-password"
            type="password"
            required
            value={values.password}
            placeholder="Create a strong password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'register-password-error' : undefined}
            onChange={(event) => updateField('password', event.target.value)}
            className={cx(
              INPUT_CLASS,
              errors.password && 'border-error focus:border-error focus:ring-error',
            )}
          />
          <FieldError id="register-password-error" message={errors.password} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Confirm password</span>
          <input
            id="register-password-confirmation"
            type="password"
            required={selectedRole === 'broker'}
            value={values.passwordConfirmation}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.passwordConfirmation)}
            aria-describedby={errors.passwordConfirmation ? 'register-password-confirmation-error' : undefined}
            onChange={(event) => updateField('passwordConfirmation', event.target.value)}
            className={cx(
              INPUT_CLASS,
              errors.passwordConfirmation && 'border-error focus:border-error focus:ring-error',
            )}
          />
          <FieldError id="register-password-confirmation-error" message={errors.passwordConfirmation} />
        </label>

        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-2.5">
            <input
              id="register-consent"
              type="checkbox"
              checked={values.acceptedTerms}
              aria-invalid={Boolean(errors.acceptedTerms)}
              aria-describedby={errors.acceptedTerms ? 'register-consent-error' : undefined}
              onChange={(event) => updateField('acceptedTerms', event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border bg-input text-brand focus:ring-brand"
            />
            <span className="text-body-sm leading-5 text-muted">
              I agree to the{' '}
              <Link to="/" className="font-medium text-brand hover:underline">
                Terms of Service
              </Link>{' '}
              and acknowledge the{' '}
              <Link to="/" className="font-medium text-brand hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          <FieldError id="register-consent-error" message={errors.acceptedTerms} />
        </div>

        <Button id="register-submit-btn" type="submit" className="mt-1 w-full py-2.5" disabled={submitting || selectedRole !== 'broker'}>
          {submitting ? 'Creating account…' : selectedRole === 'broker' ? 'Create account' : 'Registration unavailable'}
        </Button>
      </form>

      {status ? (
        <p
          role="status"
          aria-live="polite"
          className={cx('text-body-sm', submitted ? 'text-success' : 'text-muted')}
        >
          {status}
        </p>
      ) : null}

      <p className="text-center text-body-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </Card>
  )
}
