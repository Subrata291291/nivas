import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/types'
import { EmailVerificationPage } from './EmailVerificationPage'

vi.mock('../api/client', () => ({
  api: {
    post: vi.fn(),
  },
}))

import { api } from '../api/client'

const postMock = vi.mocked(api.post)

function renderVerify(initialEntry = '/verify-email') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/verify-email" element={<EmailVerificationPage />} />
        <Route path="/login" element={<div>LOGIN_PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('EmailVerificationPage', () => {
  beforeEach(() => {
    postMock.mockReset()
    localStorage.clear()
    sessionStorage.clear()
  })

  it('extracts token from URL and verifies automatically', async () => {
    postMock.mockResolvedValue({ code: 'nivas_email_verified', message: 'Email verification completed.' })

    renderVerify('/verify-email?token=test-token')

    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/broker/email/verify', { token: 'test-token' }))
    expect((await screen.findAllByText(/Email verification completed/i)).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /Continue to sign in/i })).toHaveAttribute('href', '/login')
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('submits manual token using backend contract', async () => {
    const user = userEvent.setup()
    postMock.mockResolvedValue({ code: 'nivas_email_verified', message: 'Email verification completed.' })
    renderVerify()

    await user.type(screen.getByLabelText(/Verification token/i), 'manual-token')
    await user.click(screen.getByRole('button', { name: /Verify email/i }))

    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/broker/email/verify', { token: 'manual-token' }))
    expect((await screen.findAllByText(/Email verification completed/i)).length).toBeGreaterThan(0)
  })

  it('shows invalid/expired token error', async () => {
    const user = userEvent.setup()
    postMock.mockRejectedValue(new ApiError({ message: 'The verification token is invalid or expired.', status: 400, code: 'nivas_invalid_verification_token' }))
    renderVerify()

    await user.type(screen.getByLabelText(/Verification token/i), 'bad-token')
    await user.click(screen.getByRole('button', { name: /Verify email/i }))

    expect(await screen.findByText(/invalid, expired, or already used/i)).toBeInTheDocument()
  })

  it('resends verification email with correct contract', async () => {
    const user = userEvent.setup()
    postMock.mockResolvedValue({ code: 'nivas_verification_resend_accepted', message: 'If the account is eligible for email verification, a verification email will be sent.' })
    renderVerify()

    await user.type(screen.getByLabelText(/Email address \(for resend\)/i), 'test@example.com')
    await user.click(screen.getByRole('button', { name: /Resend verification email/i }))

    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/broker/email/verification/resend', { email: 'test@example.com' }))
    expect(await screen.findByText(/verification email will be sent/i)).toBeInTheDocument()
  })

  it('handles resend rate limit and network errors', async () => {
    const user = userEvent.setup()
    postMock.mockRejectedValueOnce(new ApiError({ message: 'Too many requests.', status: 429, code: 'nivas_rate_limited' }))
    renderVerify()

    await user.type(screen.getByLabelText(/Email address \(for resend\)/i), 'test@example.com')
    await user.click(screen.getByRole('button', { name: /Resend verification email/i }))
    expect(await screen.findByText(/Too many requests/i)).toBeInTheDocument()

    postMock.mockRejectedValueOnce(new ApiError({ message: 'Network error. Please check your connection and try again.', status: 0, code: 'nivas_network_error', isNetworkError: true }))
    await user.click(screen.getByRole('button', { name: /Resend verification email/i }))
    expect(await screen.findByText(/Network error/i)).toBeInTheDocument()
  })

  it('validates resend email before calling API', async () => {
    const user = userEvent.setup()
    renderVerify()

    await user.click(screen.getByRole('button', { name: /Resend verification email/i }))
    expect(await screen.findByText(/Enter your email address to resend/i)).toBeInTheDocument()
    expect(postMock).not.toHaveBeenCalled()
  })
})
