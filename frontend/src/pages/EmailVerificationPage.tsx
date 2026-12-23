import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { cx } from '../lib/cx'
import { api } from '../api/client'
import { ApiError, type ApiMessageResponse, type ResendVerificationRequest, type VerifyEmailRequest } from '../api/types'

const INPUT_CLASS =
  'w-full rounded border border-border bg-input px-3.5 py-2.5 font-body text-body-md text-content placeholder:text-outline focus:border-brand focus:ring-1 focus:ring-brand'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function readToken(searchParams: URLSearchParams): string {
  // Backend verify contract uses `token`; support URL token flow.
  return (searchParams.get('token') || '').trim()
}

export function EmailVerificationPage() {
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const navState = (location.state as { email?: string; registered?: boolean; message?: string | null } | null) || null

  const [email, setEmail] = useState(navState?.email || '')
  const [token, setToken] = useState(readToken(searchParams))
  const [status, setStatus] = useState<string | null>(navState?.message || null)
  const [error, setError] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [resending, setResending] = useState(false)
  const [verified, setVerified] = useState(false)
  const [autoAttempted, setAutoAttempted] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Verify Your Email — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  async function verifyWithToken(tokenValue: string) {
    const trimmed = tokenValue.trim()
    if (!trimmed) {
      setError('Verification token is missing. Please use the link from your email.')
      return
    }
    setVerifying(true)
    setError(null)
    setStatus(null)
    try {
      const payload: VerifyEmailRequest = { token: trimmed }
      const res = await api.post<ApiMessageResponse>('/broker/email/verify', payload)
      setVerified(true)
      setStatus(res?.message || 'Email verification completed. You can sign in after your account is eligible.')
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'nivas_invalid_verification_token') {
          setError('This verification link is invalid, expired, or already used. You can request a new verification email.')
        } else if (err.code === 'nivas_rate_limited' || err.status === 429) {
          setError('Too many verification attempts. Please try again later.')
        } else if (err.isNetworkError) {
          setError('Network error. Please check your connection and try again.')
        } else {
          setError(err.message || 'Email verification could not be completed.')
        }
      } else {
        setError('Email verification could not be completed.')
      }
    } finally {
      setVerifying(false)
    }
  }

  useEffect(() => {
    const urlToken = readToken(searchParams)
    if (urlToken && !autoAttempted && !verified) {
      setAutoAttempted(true)
      void verifyWithToken(urlToken)
    }
  }, [searchParams, autoAttempted, verified])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await verifyWithToken(token)
  }

  async function handleResend() {
    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail) {
      setError('Enter your email address to resend the verification email.')
      return
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Enter a valid email address.')
      return
    }
    setResending(true)
    setError(null)
    setStatus(null)
    try {
      const payload: ResendVerificationRequest = { email: trimmedEmail }
      const res = await api.post<ApiMessageResponse>('/broker/email/verification/resend', payload)
      setStatus(res?.message || 'If the account is eligible for email verification, a verification email will be sent.')
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'nivas_rate_limited' || err.status === 429) {
          setError('Too many requests. Please try again later.')
        } else if (err.isNetworkError) {
          setError('Network error. Please check your connection and try again.')
        } else {
          setError(err.message || 'Could not resend verification email.')
        }
      } else {
        setError('Could not resend verification email.')
      }
    } finally {
      setResending(false)
    }
  }

  return (
    <Card className="flex flex-col gap-6 rounded-lg! p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded bg-brand-soft text-on-brand-soft">
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            mark_email_read
          </span>
        </span>
        <h1 className="mt-1 font-headline text-headline-md text-content">Verify your email</h1>
        <p className="text-body-md text-muted">
          {verified
            ? 'Your email has been verified. You can continue to sign in when your account is eligible.'
            : 'Use the verification link sent to your email. If you opened the link on this device, verification will continue automatically.'}
        </p>
      </div>

      {!verified ? (
        <form noValidate id="verify-form" className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Verification token</span>
            <input
              id="verify-token"
              type="text"
              value={token}
              placeholder="Paste verification token from your email link"
              autoComplete="off"
              onChange={(event) => {
                setToken(event.target.value)
                setError(null)
              }}
              className={INPUT_CLASS}
            />
          </label>

          <Button id="verify-submit-btn" type="submit" className="w-full py-2.5" disabled={verifying}>
            {verifying ? 'Verifying…' : 'Verify email'}
          </Button>
        </form>
      ) : (
        <div className="rounded-md border border-border bg-surface-low px-4 py-3 text-body-sm text-success" role="status">
          Email verification completed.
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-content">Email address (for resend)</span>
          <input
            id="verify-email"
            type="email"
            value={email}
            placeholder="you@example.com"
            autoComplete="email"
            onChange={(event) => {
              setEmail(event.target.value)
              setError(null)
            }}
            className={INPUT_CLASS}
          />
        </label>
        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={resending}
          className="self-start font-label text-label-md text-brand hover:underline disabled:opacity-60"
        >
          {resending ? 'Sending…' : 'Resend verification email'}
        </button>
      </div>

      {error ? (
        <p role="alert" className="text-body-sm text-error">
          {error}
        </p>
      ) : null}
      {status ? (
        <p role="status" aria-live="polite" className={cx('text-body-sm', verified ? 'text-success' : 'text-muted')}>
          {status}
        </p>
      ) : null}

      <p className="text-center text-body-sm text-muted">
        {verified ? (
          <Link to="/login" className="font-medium text-brand hover:underline">
            Continue to sign in
          </Link>
        ) : (
          <Link to="/login" className="font-medium text-brand hover:underline">
            Back to sign in
          </Link>
        )}
      </p>
    </Card>
  )
}
